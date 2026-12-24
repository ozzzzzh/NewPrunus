import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Context,
  type ReactNode,
} from 'react';
import { clearCachedUser, loadCachedUser, saveCachedUser } from '../lib/auth';
import {
  GUEST_ID,
  emptyData,
  loadUserData,
  mergeUserData,
  mergeUserDataLatest,
  saveUserData,
} from '../lib/storage';
import {
  ApiError,
  accountErrorMessage,
  fetchAccountOverview,
  fetchRemoteUserData,
  saveRemoteUserData,
  signInAccount,
  signInDemoAccount,
  signOutAccount,
  signUpAccount,
  updateAccountProfile,
} from '../lib/account';
import { buildDemoData } from '../lib/seed';
import { upgradeCuratedChineseItems } from '../lib/contentUpgrade';
import {
  captureCourseEdit,
  restoreCourseEdit,
  type CourseEditSnapshot,
} from '../lib/courseHistory';
import { isItemComplete, uid } from '../lib/utils';
import { applyTheme, detectInitialTheme, saveTheme, type Theme } from '../lib/theme';
import {
  detectInitialLanguage,
  saveLanguage,
  translate,
  type Translator,
} from '../i18n';
import type {
  AccountOverview,
  ActivityEvent,
  ActivityKind,
  AuthUser,
  CourseItem,
  GuideItem,
  StudyPlanSettings,
  LearningItem,
  QuizItem,
  RoadmapItem,
  UiLanguage,
  UserData,
} from '../types';

export type AuthMode = 'signin' | 'signup';

export interface ToastMessage {
  id: number;
  message: string;
}

export type SaveStatus = 'saved' | 'saving' | 'error';

export interface StorageStatus {
  saveStatus: SaveStatus;
  storageError: string | null;
}

export interface AppDataValue {
  ready: boolean;
  user: AuthUser | null;
  data: UserData;
  authMode: AuthMode | null;
  account: AccountOverview | null;
}

export interface AppPreferencesValue {
  language: UiLanguage;
  setLanguage: (language: UiLanguage) => void;
  toggleLanguage: () => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  t: Translator;
}

export interface AppActionsValue {
  openAuth: (mode?: AuthMode) => void;
  closeAuth: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signInDemo: () => Promise<void>;
  signOut: () => void;
  refreshAccount: () => Promise<AccountOverview | null>;
  updateProfile: (input: { name?: string; avatar?: string | null }) => Promise<void>;
  setStudyPlan: (settings: StudyPlanSettings) => void;
  addItem: (item: LearningItem) => void;
  updateItem: (
    itemId: string,
    updater: (item: LearningItem) => LearningItem,
    options?: { recordHistory?: boolean },
  ) => void;
  /** Undo the last manual edit to a course's knowledge tree or lesson highlights. */
  undoItemEdit: (itemId: string) => boolean;
  canUndoItemEdit: (itemId: string) => boolean;
  deleteItem: (itemId: string) => void;
  resetItemProgress: (itemId: string) => void;
  toggleUnit: (itemId: string, unitId: string) => void;
  recordQuizAttempt: (itemId: string, answers: (number | null)[], score: number) => void;
  touchItem: (itemId: string) => void;
  importData: (incoming: UserData) => void;
  notify: (message: string) => void;
}

export interface AppContextValue
  extends AppDataValue,
    AppPreferencesValue,
    AppActionsValue,
    StorageStatus {
  toast: ToastMessage | null;
}

const AppDataContext = createContext<AppDataValue | null>(null);
const AppReadyContext = createContext(false);
const AppPreferencesContext = createContext<AppPreferencesValue | null>(null);
const AppActionsContext = createContext<AppActionsValue | null>(null);
const AppToastContext = createContext<ToastMessage | null>(null);
const AppStorageContext = createContext<StorageStatus>({
  saveStatus: 'saved',
  storageError: null,
});

function unitInfo(
  item: CourseItem | RoadmapItem | GuideItem,
  unitId: string,
): { kind: ActivityKind; label: string } | null {
  if (item.type === 'course') {
    for (const module of item.modules) {
      const lesson = module.lessons.find((entry) => entry.id === unitId);
      if (lesson) return { kind: 'lesson', label: lesson.title };
    }
  }
  if (item.type === 'roadmap') {
    const node = item.nodes.find((entry) => entry.id === unitId);
    if (node) return { kind: 'node', label: node.title };
  }
  if (item.type === 'guide') {
    const section = item.sections.find((entry) => entry.id === unitId);
    if (section) return { kind: 'section', label: section.title };
  }
  return null;
}

function isUnitDone(item: CourseItem | RoadmapItem | GuideItem, unitId: string): boolean {
  if (item.type === 'course') return item.progress.completedLessonIds.includes(unitId);
  if (item.type === 'roadmap') return item.progress.completedNodeIds.includes(unitId);
  return item.progress.readSectionIds.includes(unitId);
}

function toggleUnitInItem(
  item: CourseItem | RoadmapItem | GuideItem,
  unitId: string,
  now: string,
): CourseItem | RoadmapItem | GuideItem {
  if (item.type === 'course') {
    const done = item.progress.completedLessonIds.includes(unitId);
    return {
      ...item,
      updatedAt: now,
      lastAccessedAt: now,
      progress: {
        ...item.progress,
        completedLessonIds: done
          ? item.progress.completedLessonIds.filter((id) => id !== unitId)
          : [...item.progress.completedLessonIds, unitId],
        currentLessonId: unitId,
      },
    };
  }
  if (item.type === 'roadmap') {
    const done = item.progress.completedNodeIds.includes(unitId);
    return {
      ...item,
      updatedAt: now,
      lastAccessedAt: now,
      progress: {
        ...item.progress,
        completedNodeIds: done
          ? item.progress.completedNodeIds.filter((id) => id !== unitId)
          : [...item.progress.completedNodeIds, unitId],
        lastNodeId: unitId,
      },
    };
  }
  const done = item.progress.readSectionIds.includes(unitId);
  return {
    ...item,
    updatedAt: now,
    lastAccessedAt: now,
    progress: {
      ...item.progress,
      readSectionIds: done
        ? item.progress.readSectionIds.filter((id) => id !== unitId)
        : [...item.progress.readSectionIds, unitId],
    },
  };
}

const SAVE_DEBOUNCE_MS = 350;
const STORAGE_NOTICE_COOLDOWN_MS = 5000;
const MAX_UNDO_STEPS = 60;

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [data, setData] = useState<UserData>(emptyData);
  const [account, setAccount] = useState<AccountOverview | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [storageError, setStorageError] = useState<string | null>(null);
  const [language, setLanguageState] = useState<UiLanguage>(() => detectInitialLanguage());
  const [theme, setThemeState] = useState<Theme>(() => detectInitialTheme());

  const dataRef = useRef(data);
  const userRef = useRef(user);
  const serverVersionRef = useRef(0);
  const remoteSaveSeqRef = useRef(0);
  const languageRef = useRef(language);
  const tRef = useRef<Translator>((text, vars) => translate(language, text, vars));
  dataRef.current = data;
  userRef.current = user;
  languageRef.current = language;

  const t = useMemo<Translator>(
    () => (text, vars) => translate(language, text, vars),
    [language],
  );
  tRef.current = t;

  const toastTimer = useRef<number | null>(null);
  const courseHistoryRef = useRef(new Map<string, CourseEditSnapshot[]>());
  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<{ userId: string; data: UserData } | null>(null);
  const lastStorageNoticeRef = useRef(0);
  const lastSaveFailedRef = useRef(false);

  const setLanguage = useCallback((next: UiLanguage) => {
    setLanguageState(next);
    saveLanguage(next);
  }, []);
  const toggleLanguage = useCallback(() => {
    setLanguageState((current) => {
      const next: UiLanguage = current === 'zh' ? 'en' : 'zh';
      saveLanguage(next);
      return next;
    });
  }, []);
  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    saveTheme(next);
  }, []);
  const toggleTheme = useCallback(() => {
    setThemeState((current) => {
      const next: Theme = current === 'light' ? 'dark' : 'light';
      saveTheme(next);
      return next;
    });
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
    document.title =
      language === 'zh'
        ? 'Skilltrail — 把任何目标变成学习路径'
        : 'Skilltrail — Turn any goal into a learning path';
  }, [language]);

  const notify = useCallback((message: string) => {
    setToast({ id: Date.now(), message });
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  // Restore the server session (HttpOnly cookie) and sync the account workspace.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const overview = await fetchAccountOverview();
        if (cancelled) return;
        setAccount(overview);
        if (overview.user) {
          saveCachedUser(overview.user);
          let remote = { data: emptyData(), version: 0 };
          try {
            remote = await fetchRemoteUserData();
          } catch {
            // Offline data still comes from the local cache below.
          }
          const cached = loadUserData(overview.user.id);
          const merged = upgradeCuratedChineseItems(
            mergeUserDataLatest(remote.data, cached),
          );
          serverVersionRef.current = remote.version;
          setUser(overview.user);
          setData(merged);
          saveUserData(overview.user.id, merged);
          if (JSON.stringify(merged) !== JSON.stringify(remote.data)) {
            try {
              const saved = await saveRemoteUserData(merged, remote.version);
              serverVersionRef.current = saved.version;
            } catch {
              // The normal save loop will retry and merge conflicts.
            }
          }
        } else {
          setUser(null);
          setData(upgradeCuratedChineseItems(loadUserData(GUEST_ID)));
        }
      } catch {
        const cachedUser = loadCachedUser();
        if (cachedUser) {
          setUser(cachedUser);
          setData(upgradeCuratedChineseItems(loadUserData(cachedUser.id)));
        } else {
          setUser(null);
          setData(upgradeCuratedChineseItems(loadUserData(GUEST_ID)));
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const pushRemoteSave = useCallback(
    async (userId: string, snapshot: UserData, quiet = false) => {
      if (!userRef.current || userRef.current.id !== userId) return;
      const seq = ++remoteSaveSeqRef.current;
      setSaveStatus('saving');
      try {
        const saved = await saveRemoteUserData(snapshot, serverVersionRef.current);
        serverVersionRef.current = saved.version;
        if (seq === remoteSaveSeqRef.current) {
          setSaveStatus('saved');
          setStorageError(null);
          lastSaveFailedRef.current = false;
        }
      } catch (error) {
        if (error instanceof ApiError && error.code === 'version_conflict') {
          const payload = error.payload as { data?: UserData; version?: number } | null;
          const serverData =
            payload?.data && Array.isArray(payload.data.items) ? payload.data : emptyData();
          const merged = upgradeCuratedChineseItems(
            mergeUserDataLatest(serverData, snapshot),
          );
          serverVersionRef.current = Number(payload?.version ?? 0);
          setData(merged);
          saveUserData(userId, merged);
          try {
            const retried = await saveRemoteUserData(merged, serverVersionRef.current);
            serverVersionRef.current = retried.version;
            if (seq === remoteSaveSeqRef.current) {
              setSaveStatus('saved');
              setStorageError(null);
              lastSaveFailedRef.current = false;
            }
          } catch (retryError) {
            const message = tRef.current(accountErrorMessage(retryError));
            setSaveStatus('error');
            setStorageError(message);
          }
          return;
        }
        const message =
          error instanceof ApiError && error.status === 401
            ? tRef.current('Your session expired. Sign in again to sync your progress.')
            : tRef.current(accountErrorMessage(error));
        setSaveStatus('error');
        setStorageError(message);
        if (!quiet) {
          const now = Date.now();
          if (
            !lastSaveFailedRef.current ||
            now - lastStorageNoticeRef.current > STORAGE_NOTICE_COOLDOWN_MS
          ) {
            lastStorageNoticeRef.current = now;
            notify(message);
          }
        }
        lastSaveFailedRef.current = true;
      }
    },
    [notify],
  );

  const persistNow = useCallback(
    (userId: string, snapshot: UserData, quiet = false) => {
      const result = saveUserData(userId, snapshot);
      if (!result.ok) {
        setSaveStatus('error');
        const message =
          result.reason === 'quota'
            ? 'Browser storage is full. Export your data and remove old items.'
            : result.reason === 'unavailable'
              ? 'Browser storage is unavailable. Progress will only last for this tab.'
              : 'Could not save your progress to this browser.';
        const localized = tRef.current(message);
        setStorageError(localized);
        if (!quiet) {
          const now = Date.now();
          if (
            !lastSaveFailedRef.current ||
            now - lastStorageNoticeRef.current > STORAGE_NOTICE_COOLDOWN_MS
          ) {
            lastStorageNoticeRef.current = now;
            notify(localized);
          }
        }
        lastSaveFailedRef.current = true;
        return false;
      }
      if (userId !== GUEST_ID && userRef.current?.id === userId) {
        setSaveStatus('saving');
        void pushRemoteSave(userId, snapshot, quiet);
      } else {
        setSaveStatus('saved');
        setStorageError(null);
        lastSaveFailedRef.current = false;
      }
      return true;
    },
    [notify, pushRemoteSave],
  );

  const cancelPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    pendingSaveRef.current = null;
  }, []);

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    pendingSaveRef.current = null;
    if (pending) persistNow(pending.userId, pending.data, true);
  }, [persistNow]);

  // Persist every change for the active account (or the guest workspace), debounced
  // so typing or rapid progress updates do not serialize the whole library repeatedly.
  useEffect(() => {
    if (!ready) return;
    const userId = user ? user.id : GUEST_ID;
    pendingSaveRef.current = { userId, data };
    setSaveStatus('saving');
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      const pending = pendingSaveRef.current;
      pendingSaveRef.current = null;
      if (pending) persistNow(pending.userId, pending.data);
    }, SAVE_DEBOUNCE_MS);
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [ready, user, data, persistNow]);

  // Flush pending writes when the tab is hidden or closed.
  useEffect(() => {
    const onPageHide = () => flushPendingSave();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushPendingSave();
    };
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibility);
      flushPendingSave();
    };
  }, [flushPendingSave]);

  const openAuth = useCallback((mode: AuthMode = 'signin') => setAuthMode(mode), []);
  const closeAuth = useCallback(() => setAuthMode(null), []);

  const refreshAccount = useCallback(async () => {
    try {
      const overview = await fetchAccountOverview();
      setAccount(overview);
      if (overview.user) {
        saveCachedUser(overview.user);
        setUser((current) =>
          current && current.id === overview.user!.id ? { ...current, ...overview.user } : current,
        );
      }
      return overview;
    } catch (error) {
      notify(tRef.current(accountErrorMessage(error)));
      return null;
    }
  }, [notify]);

  const updateProfile = useCallback(
    async (input: { name?: string; avatar?: string | null }) => {
      const { user: updated } = await updateAccountProfile(input);
      saveCachedUser(updated);
      setUser(updated);
      setAccount((current) => (current ? { ...current, user: updated } : current));
    },
    [],
  );

  const setStudyPlan = useCallback((settings: StudyPlanSettings) => {
    setData((current) => ({
      ...current,
      studyPlan: {
        dailyMinutes: Math.min(240, Math.max(10, Math.round(settings.dailyMinutes / 5) * 5)),
        daysPerWeek: Math.min(7, Math.max(1, Math.round(settings.daysPerWeek))),
      },
    }));
  }, []);

  const completeAuth = useCallback(
    async (
      serverUser: AuthUser,
      mode: 'signin' | 'signup' | 'demo',
      welcome: string,
      seedData?: UserData,
    ) => {
      let remote = { data: emptyData(), version: 0 };
      let overview: AccountOverview | null = null;
      try {
        remote = await fetchRemoteUserData();
      } catch {
        // Fall back to local cache if the data endpoint is briefly unavailable.
      }
      try {
        overview = await fetchAccountOverview();
      } catch {
        // The account can be refreshed after the workspace is displayed.
      }
      const cached = loadUserData(serverUser.id);
      const guestSnapshot = dataRef.current;
      let base: UserData;
      if (mode === 'signup' || mode === 'demo') {
        base = mergeUserDataLatest(remote.data, seedData ?? guestSnapshot);
      } else {
        base = mergeUserDataLatest(remote.data, cached);
      }
      const merged = upgradeCuratedChineseItems(base);

      cancelPendingSave();
      courseHistoryRef.current.clear();
      if (mode === 'signup' || mode === 'demo') {
        // Guest work now belongs to the account.
        saveUserData(GUEST_ID, emptyData());
      }
      saveUserData(serverUser.id, merged);
      saveCachedUser(serverUser);
      serverVersionRef.current = remote.version;
      if (JSON.stringify(merged) !== JSON.stringify(remote.data)) {
        try {
          const saved = await saveRemoteUserData(merged, remote.version);
          serverVersionRef.current = saved.version;
        } catch (error) {
          notify(tRef.current(accountErrorMessage(error)));
        }
      }
      setUser(serverUser);
      setData(merged);
      if (overview) {
        setAccount(overview);
      } else {
        try {
          setAccount(await fetchAccountOverview());
        } catch {
          setAccount(null);
        }
      }
      setAuthMode(null);
      notify(welcome);
    },
    [cancelPendingSave, notify],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const { user: serverUser } = await signInAccount(email, password);
      await completeAuth(
        serverUser,
        'signin',
        tRef.current('Welcome back, {name}!', { name: serverUser.name.split(' ')[0] }),
      );
    },
    [completeAuth],
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const result = await signUpAccount(name, email, password);
      if (result.requiresVerification) {
        setAuthMode(null);
        notify(
          tRef.current(
            result.emailSent === false
              ? 'Verification email could not be sent. Try resending it later.'
              : 'Verification email sent. Check your inbox, then sign in.',
          ),
        );
        return;
      }
      await completeAuth(
        result.user,
        'signup',
        tRef.current('Welcome to Skilltrail, {name}!', {
          name: result.user.name.split(' ')[0],
        }),
      );
    },
    [completeAuth, notify],
  );

  const signInDemo = useCallback(async () => {
    const demoData = buildDemoData(languageRef.current);
    const { user: serverUser } = await signInDemoAccount();
    await completeAuth(
      serverUser,
      'demo',
      tRef.current('Signed in to the demo workspace'),
      demoData,
    );
  }, [completeAuth]);

  const signOut = useCallback(() => {
    flushPendingSave();
    cancelPendingSave();
    courseHistoryRef.current.clear();
    clearCachedUser();
    serverVersionRef.current = 0;
    void signOutAccount().catch(() => {
      // The browser session cookie is cleared on the next request anyway.
    });
    setUser(null);
    setData(upgradeCuratedChineseItems(loadUserData(GUEST_ID)));
    setAuthMode(null);
    void fetchAccountOverview()
      .then((overview) => setAccount(overview))
      .catch(() => setAccount(null));
    notify(tRef.current('Signed out'));
  }, [cancelPendingSave, flushPendingSave, notify]);

  // Keep plan/usage state fresh so quota warnings and the account badge track
  // server-side metering without forcing the user to reload.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const refresh = async () => {
      try {
        const overview = await fetchAccountOverview();
        if (cancelled) return;
        setAccount(overview);
        if (overview.user) {
          saveCachedUser(overview.user);
        } else {
          setUser(null);
          clearCachedUser();
          setData(upgradeCuratedChineseItems(loadUserData(GUEST_ID)));
          setAuthMode(null);
        }
      } catch {
        // Keep the last known plan/usage while offline.
      }
    };
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [user]);

  const addItem = useCallback((item: LearningItem) => {
    setData((previous) => ({
      ...previous,
      items: [item, ...previous.items.filter((entry) => entry.id !== item.id)],
    }));
  }, []);

  const updateItem = useCallback(
    (
      itemId: string,
      updater: (item: LearningItem) => LearningItem,
      options?: { recordHistory?: boolean },
    ) => {
      const now = new Date().toISOString();

      if (options?.recordHistory) {
        const current = dataRef.current.items.find((item) => item.id === itemId);
        if (current) {
          const next = updater(current);
          if (next !== current) {
            const snapshot = captureCourseEdit(current);
            if (snapshot) {
              const stack = courseHistoryRef.current.get(itemId) ?? [];
              stack.push(snapshot);
              if (stack.length > MAX_UNDO_STEPS) stack.shift();
              courseHistoryRef.current.set(itemId, stack);
            }
          }
        }
      }

      setData((previous) => {
        let changed = false;
        const items = previous.items.map((item) => {
          if (item.id !== itemId) return item;
          const next = updater(item);
          // Returning the same reference means "nothing to do"; skip the write
          // so duplicate background results do not bump updatedAt repeatedly.
          if (next === item) return item;
          changed = true;
          return { ...next, updatedAt: now };
        });
        return changed ? { ...previous, items } : previous;
      });
    },
    [],
  );

  const undoItemEdit = useCallback((itemId: string) => {
    const stack = courseHistoryRef.current.get(itemId);
    if (!stack || stack.length === 0) return false;
    const snapshot = stack.pop();
    if (stack.length === 0) courseHistoryRef.current.delete(itemId);
    if (!snapshot) return false;
    const now = new Date().toISOString();
    setData((previous) => {
      let changed = false;
      const items = previous.items.map((item) => {
        if (item.id !== itemId) return item;
        const restored = restoreCourseEdit(item, snapshot);
        if (restored === item) return item;
        changed = true;
        return { ...restored, updatedAt: now };
      });
      return changed ? { ...previous, items } : previous;
    });
    return true;
  }, []);

  const canUndoItemEdit = useCallback(
    (itemId: string) => (courseHistoryRef.current.get(itemId)?.length ?? 0) > 0,
    [],
  );

  const deleteItem = useCallback(
    (itemId: string) => {
      const target = dataRef.current.items.find((item) => item.id === itemId);
      courseHistoryRef.current.delete(itemId);
      setData((previous) => ({
        ...previous,
        items: previous.items.filter((item) => item.id !== itemId),
        activity: previous.activity.filter((event) => event.itemId !== itemId),
      }));
      if (target) notify(tRef.current('“{title}” deleted', { title: target.title }));
    },
    [notify],
  );

  const resetItemProgress = useCallback(
    (itemId: string) => {
      const now = new Date().toISOString();
      setData((previous) => {
        const items = previous.items.map((item) => {
          if (item.id !== itemId) return item;
          if (item.type === 'course') {
            return {
              ...item,
              updatedAt: now,
              lastAccessedAt: now,
              progress: { completedLessonIds: [] },
            } satisfies CourseItem;
          }
          if (item.type === 'roadmap') {
            return {
              ...item,
              updatedAt: now,
              lastAccessedAt: now,
              progress: { completedNodeIds: [] },
            } satisfies RoadmapItem;
          }
          if (item.type === 'guide') {
            return {
              ...item,
              updatedAt: now,
              lastAccessedAt: now,
              progress: { readSectionIds: [] },
            } satisfies GuideItem;
          }
          return {
            ...item,
            updatedAt: now,
            lastAccessedAt: now,
            progress: { attempts: 0, bestScore: null, lastScore: null },
          } satisfies QuizItem;
        });
        return {
          ...previous,
          items,
          activity: previous.activity.filter((event) => event.itemId !== itemId),
        };
      });
      notify(tRef.current('Progress reset'));
    },
    [notify],
  );

  const toggleUnit = useCallback(
    (itemId: string, unitId: string) => {
      const snapshot = dataRef.current;
      const item = snapshot.items.find((entry) => entry.id === itemId);
      if (!item || item.type === 'quiz') return;

      const info = unitInfo(item, unitId);
      if (!info) return;

      const wasDone = isUnitDone(item, unitId);
      const now = new Date().toISOString();
      const nextItem = toggleUnitInItem(item, unitId, now);

      setData((previous) => {
        const currentItem = previous.items.find((entry) => entry.id === itemId);
        if (!currentItem || currentItem.type === 'quiz') return previous;
        const currentInfo = unitInfo(currentItem, unitId);
        if (!currentInfo) return previous;
        const currentlyDone = isUnitDone(currentItem, unitId);
        const updated = toggleUnitInItem(currentItem, unitId, now);

        let nextActivity: ActivityEvent[];
        if (currentlyDone) {
          nextActivity = previous.activity.filter(
            (event) =>
              !(
                event.itemId === itemId &&
                event.kind === currentInfo.kind &&
                event.unitId === unitId
              ),
          );
        } else {
          const event: ActivityEvent = {
            id: uid('evt'),
            kind: currentInfo.kind,
            label: currentInfo.label,
            itemId,
            unitId,
            at: now,
          };
          nextActivity = [event, ...previous.activity];
        }

        return {
          ...previous,
          items: previous.items.map((entry) => (entry.id === itemId ? updated : entry)),
          activity: nextActivity,
        };
      });

      if (!wasDone && isItemComplete(nextItem) && !isItemComplete(item)) {
        notify(tRef.current('“{title}” complete — great work!', { title: nextItem.title }));
      }
    },
    [notify],
  );

  const recordQuizAttempt = useCallback(
    (itemId: string, answers: (number | null)[], score: number) => {
      const now = new Date().toISOString();
      const snapshot = dataRef.current;
      const item = snapshot.items.find((entry) => entry.id === itemId);
      if (!item || item.type !== 'quiz') return;

      setData((previous) => {
        const current = previous.items.find((entry) => entry.id === itemId);
        if (!current || current.type !== 'quiz') return previous;
        const nextItem: QuizItem = {
          ...current,
          updatedAt: now,
          lastAccessedAt: now,
          progress: {
            attempts: current.progress.attempts + 1,
            bestScore: Math.max(current.progress.bestScore ?? 0, score),
            lastScore: score,
            lastAttemptAt: now,
            lastAnswers: answers,
          },
        };
        const event: ActivityEvent = {
          id: uid('evt'),
          kind: 'quiz',
          label: tRef.current('{title} — scored {score}%', { title: current.title, score }),
          itemId,
          unitId: uid('attempt'),
          at: now,
        };
        return {
          ...previous,
          items: previous.items.map((entry) => (entry.id === itemId ? nextItem : entry)),
          activity: [event, ...previous.activity],
        };
      });

      if (score >= item.passScore) {
        notify(tRef.current('Quiz passed with {score}%!', { score }));
      } else {
        notify(
          tRef.current('Quiz saved — you scored {score}%. Review and retake anytime.', {
            score,
          }),
        );
      }
    },
    [notify],
  );

  const touchItem = useCallback((itemId: string) => {
    const now = new Date().toISOString();
    setData((previous) => ({
      ...previous,
      items: previous.items.map((item) =>
        item.id === itemId ? { ...item, lastAccessedAt: now } : item,
      ),
    }));
  }, []);

  const importData = useCallback((incoming: UserData) => {
    setData((previous) =>
      upgradeCuratedChineseItems(mergeUserData(previous, incoming)),
    );
  }, []);

  const dataValue = useMemo<AppDataValue>(
    () => ({ ready, user, data, authMode, account }),
    [ready, user, data, authMode, account],
  );
  const preferencesValue = useMemo<AppPreferencesValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      theme,
      setTheme,
      toggleTheme,
      t,
    }),
    [language, setLanguage, toggleLanguage, theme, setTheme, toggleTheme, t],
  );
  const actionsValue = useMemo<AppActionsValue>(
    () => ({
      openAuth,
      closeAuth,
      signIn,
      signUp,
      signInDemo,
      signOut,
      refreshAccount,
      updateProfile,
      setStudyPlan,
      addItem,
      updateItem,
      undoItemEdit,
      canUndoItemEdit,
      deleteItem,
      resetItemProgress,
      toggleUnit,
      recordQuizAttempt,
      touchItem,
      importData,
      notify,
    }),
    [
      openAuth,
      closeAuth,
      signIn,
      signUp,
      signInDemo,
      signOut,
      refreshAccount,
      updateProfile,
      setStudyPlan,
      addItem,
      updateItem,
      undoItemEdit,
      canUndoItemEdit,
      deleteItem,
      resetItemProgress,
      toggleUnit,
      recordQuizAttempt,
      touchItem,
      importData,
      notify,
    ],
  );
  const storageValue = useMemo<StorageStatus>(
    () => ({ saveStatus, storageError }),
    [saveStatus, storageError],
  );

  return (
    <AppReadyContext.Provider value={ready}>
      <AppDataContext.Provider value={dataValue}>
        <AppPreferencesContext.Provider value={preferencesValue}>
          <AppActionsContext.Provider value={actionsValue}>
            <AppToastContext.Provider value={toast}>
              <AppStorageContext.Provider value={storageValue}>
                {children}
              </AppStorageContext.Provider>
            </AppToastContext.Provider>
          </AppActionsContext.Provider>
        </AppPreferencesContext.Provider>
      </AppDataContext.Provider>
    </AppReadyContext.Provider>
  );
}

function useRequiredContext<T>(context: Context<T | null>, name: string): T {
  const value = useContext(context);
  if (value === null) throw new Error(`use${name} must be used inside AppProvider`);
  return value;
}

export function useAppReady(): boolean {
  return useContext(AppReadyContext);
}

export function useAppData(): AppDataValue {
  return useRequiredContext(AppDataContext, 'AppData');
}

export function useAppPreferences(): AppPreferencesValue {
  return useRequiredContext(AppPreferencesContext, 'AppPreferences');
}

export function useAppActions(): AppActionsValue {
  return useRequiredContext(AppActionsContext, 'AppActions');
}

export function useAppStorage(): StorageStatus {
  return useContext(AppStorageContext);
}

export function useAppToastMessage(): ToastMessage | null {
  return useContext(AppToastContext);
}

export function useApp(): AppContextValue {
  const data = useAppData();
  const preferences = useAppPreferences();
  const actions = useAppActions();
  const toast = useAppToastMessage();
  const storage = useAppStorage();

  return useMemo(
    () => ({ ...data, ...preferences, ...actions, toast, ...storage }),
    [data, preferences, actions, toast, storage],
  );
}

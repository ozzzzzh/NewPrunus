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
import {
  authenticate,
  ensureDemoAccount,
  registerUser,
  toAuthUser,
} from '../lib/auth';
import {
  GUEST_ID,
  emptyData,
  getSessionUserId,
  loadUserData,
  loadUsers,
  mergeUserData,
  saveUserData,
  setSessionUserId,
  type StoredUser,
} from '../lib/storage';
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
  ActivityEvent,
  ActivityKind,
  AuthUser,
  CourseItem,
  GuideItem,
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
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [storageError, setStorageError] = useState<string | null>(null);
  const [language, setLanguageState] = useState<UiLanguage>(() => detectInitialLanguage());
  const [theme, setThemeState] = useState<Theme>(() => detectInitialTheme());

  const dataRef = useRef(data);
  const userRef = useRef(user);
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

  // Restore the session and make sure the demo account exists.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        await ensureDemoAccount(languageRef.current);
      } catch {
        // Ignore seeding errors; the guest workspace should still open.
      }
      if (cancelled) return;

      const sessionId = getSessionUserId();
      let sessionUser: AuthUser | null = null;
      if (sessionId) {
        const stored = loadUsers().find((entry) => entry.id === sessionId);
        if (stored) sessionUser = toAuthUser(stored);
      }

      setUser(sessionUser);
      setData(upgradeCuratedChineseItems(loadUserData(sessionUser ? sessionUser.id : GUEST_ID)));
      setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const persistNow = useCallback(
    (userId: string, snapshot: UserData, quiet = false) => {
      const result = saveUserData(userId, snapshot);
      if (result.ok) {
        setSaveStatus('saved');
        setStorageError(null);
        lastSaveFailedRef.current = false;
        return true;
      }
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
        if (!lastSaveFailedRef.current || now - lastStorageNoticeRef.current > STORAGE_NOTICE_COOLDOWN_MS) {
          lastStorageNoticeRef.current = now;
          notify(localized);
        }
      }
      lastSaveFailedRef.current = true;
      return false;
    },
    [notify],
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

  const completeAuth = useCallback(
    (stored: StoredUser, welcome: string) => {
      const existingUser = userRef.current;
      const accountData = loadUserData(stored.id);
      const merged = upgradeCuratedChineseItems(
        existingUser ? accountData : mergeUserData(accountData, dataRef.current),
      );

      cancelPendingSave();
      courseHistoryRef.current.clear();
      if (!existingUser) {
        // Guest work now belongs to the account.
        saveUserData(GUEST_ID, emptyData());
      }
      persistNow(stored.id, merged, true);
      setSessionUserId(stored.id);
      setUser(toAuthUser(stored));
      setData(merged);
      setAuthMode(null);
      notify(welcome);
    },
    [cancelPendingSave, notify, persistNow],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const stored = await authenticate(email, password);
      if (!stored) throw new Error(tRef.current('Incorrect email or password. Try again.'));
      completeAuth(
        stored,
        tRef.current('Welcome back, {name}!', { name: stored.name.split(' ')[0] }),
      );
    },
    [completeAuth],
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const stored = await registerUser(name, email, password);
      completeAuth(
        stored,
        tRef.current('Welcome to Skilltrail, {name}!', { name: stored.name.split(' ')[0] }),
      );
    },
    [completeAuth],
  );

  const signInDemo = useCallback(async () => {
    const stored = await ensureDemoAccount(languageRef.current);
    completeAuth(stored, tRef.current('Signed in to the demo workspace'));
  }, [completeAuth]);

  const signOut = useCallback(() => {
    flushPendingSave();
    cancelPendingSave();
    courseHistoryRef.current.clear();
    setSessionUserId(null);
    setUser(null);
    setData(upgradeCuratedChineseItems(loadUserData(GUEST_ID)));
    setAuthMode(null);
    notify(tRef.current('Signed out'));
  }, [cancelPendingSave, flushPendingSave, notify]);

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
    () => ({ ready, user, data, authMode }),
    [ready, user, data, authMode],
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

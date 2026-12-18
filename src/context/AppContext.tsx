import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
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

interface AppContextValue {
  ready: boolean;
  user: AuthUser | null;
  data: UserData;
  authMode: AuthMode | null;
  toast: ToastMessage | null;
  language: UiLanguage;
  setLanguage: (language: UiLanguage) => void;
  toggleLanguage: () => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  t: Translator;
  openAuth: (mode?: AuthMode) => void;
  closeAuth: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signInDemo: () => Promise<void>;
  signOut: () => void;
  addItem: (item: LearningItem) => void;
  updateItem: (itemId: string, updater: (item: LearningItem) => LearningItem) => void;
  deleteItem: (itemId: string) => void;
  resetItemProgress: (itemId: string) => void;
  toggleUnit: (itemId: string, unitId: string) => void;
  recordQuizAttempt: (itemId: string, answers: (number | null)[], score: number) => void;
  touchItem: (itemId: string) => void;
  notify: (message: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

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

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [data, setData] = useState<UserData>(emptyData);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [language, setLanguageState] = useState<UiLanguage>(() => detectInitialLanguage());
  const [theme, setThemeState] = useState<Theme>(() => detectInitialTheme());
  const toastTimer = useRef<number | null>(null);
  const t = useMemo<Translator>(
    () => (text, vars) => translate(language, text, vars),
    [language],
  );

  const setLanguage = (next: UiLanguage) => {
    setLanguageState(next);
    saveLanguage(next);
  };
  const toggleLanguage = () => setLanguage(language === 'zh' ? 'en' : 'zh');
  const setTheme = (next: Theme) => {
    setThemeState(next);
    saveTheme(next);
  };
  const toggleTheme = () => setTheme(theme === 'light' ? 'dark' : 'light');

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
        await ensureDemoAccount(language);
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

  // Persist every change for the active account (or the guest workspace).
  useEffect(() => {
    if (!ready) return;
    saveUserData(user ? user.id : GUEST_ID, data);
  }, [ready, user, data]);

  const openAuth = (mode: AuthMode = 'signin') => setAuthMode(mode);
  const closeAuth = () => setAuthMode(null);

  const completeAuth = (stored: StoredUser, welcome: string) => {
    const accountData = loadUserData(stored.id);
    const merged = upgradeCuratedChineseItems(
      user ? accountData : mergeUserData(accountData, data),
    );

    if (!user) {
      // Guest work now belongs to the account.
      saveUserData(GUEST_ID, emptyData());
    }
    saveUserData(stored.id, merged);
    setSessionUserId(stored.id);
    setUser(toAuthUser(stored));
    setData(merged);
    setAuthMode(null);
    notify(welcome);
  };

  const signIn = async (email: string, password: string) => {
    const stored = await authenticate(email, password);
    if (!stored) throw new Error(t('Incorrect email or password. Try again.'));
    completeAuth(stored, t('Welcome back, {name}!', { name: stored.name.split(' ')[0] }));
  };

  const signUp = async (name: string, email: string, password: string) => {
    const stored = await registerUser(name, email, password);
    completeAuth(stored, t('Welcome to Skilltrail, {name}!', { name: stored.name.split(' ')[0] }));
  };

  const signInDemo = async () => {
    const stored = await ensureDemoAccount(language);
    completeAuth(stored, t('Signed in to the demo workspace'));
  };

  const signOut = () => {
    setSessionUserId(null);
    setUser(null);
    setData(upgradeCuratedChineseItems(loadUserData(GUEST_ID)));
    setAuthMode(null);
    notify(t('Signed out'));
  };

  const addItem = (item: LearningItem) => {
    setData((previous) => ({
      ...previous,
      items: [item, ...previous.items.filter((entry) => entry.id !== item.id)],
    }));
  };

  const updateItem = (itemId: string, updater: (item: LearningItem) => LearningItem) => {
    const now = new Date().toISOString();
    setData((previous) => ({
      ...previous,
      items: previous.items.map((item) =>
        item.id === itemId ? { ...updater(item), updatedAt: now } : item,
      ),
    }));
  };

  const deleteItem = (itemId: string) => {
    const target = data.items.find((item) => item.id === itemId);
    setData((previous) => ({
      items: previous.items.filter((item) => item.id !== itemId),
      activity: previous.activity.filter((event) => event.itemId !== itemId),
    }));
    if (target) notify(t('“{title}” deleted', { title: target.title }));
  };

  const resetItemProgress = (itemId: string) => {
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
        items,
        activity: previous.activity.filter((event) => event.itemId !== itemId),
      };
    });
    notify(t('Progress reset'));
  };

  const toggleUnit = (itemId: string, unitId: string) => {
    const item = data.items.find((entry) => entry.id === itemId);
    if (!item || item.type === 'quiz') return;

    const info = unitInfo(item, unitId);
    if (!info) return;

    const wasDone = isUnitDone(item, unitId);
    const now = new Date().toISOString();
    const nextItem = toggleUnitInItem(item, unitId, now);

    const nextItems = data.items.map((entry) => (entry.id === itemId ? nextItem : entry));
    let nextActivity: ActivityEvent[];

    if (wasDone) {
      nextActivity = data.activity.filter(
        (event) =>
          !(event.itemId === itemId && event.kind === info.kind && event.unitId === unitId),
      );
    } else {
      const event: ActivityEvent = {
        id: uid('evt'),
        kind: info.kind,
        label: info.label,
        itemId,
        unitId,
        at: now,
      };
      nextActivity = [event, ...data.activity];
    }

    setData({ items: nextItems, activity: nextActivity });

    if (!wasDone && isItemComplete(nextItem) && !isItemComplete(item)) {
      notify(t('“{title}” complete — great work!', { title: nextItem.title }));
    }
  };

  const recordQuizAttempt = (itemId: string, answers: (number | null)[], score: number) => {
    const now = new Date().toISOString();
    const item = data.items.find((entry) => entry.id === itemId);
    if (!item || item.type !== 'quiz') return;

    const nextItem: QuizItem = {
      ...item,
      updatedAt: now,
      lastAccessedAt: now,
      progress: {
        attempts: item.progress.attempts + 1,
        bestScore: Math.max(item.progress.bestScore ?? 0, score),
        lastScore: score,
        lastAttemptAt: now,
        lastAnswers: answers,
      },
    };

    const event: ActivityEvent = {
      id: uid('evt'),
      kind: 'quiz',
      label: t('{title} — scored {score}%', { title: item.title, score }),
      itemId,
      unitId: uid('attempt'),
      at: now,
    };

    setData({
      items: data.items.map((entry) => (entry.id === itemId ? nextItem : entry)),
      activity: [event, ...data.activity],
    });

    if (score >= item.passScore) {
      notify(t('Quiz passed with {score}%!', { score }));
    } else {
      notify(
        t('Quiz saved — you scored {score}%. Review and retake anytime.', { score }),
      );
    }
  };

  const touchItem = (itemId: string) => {
    const now = new Date().toISOString();
    setData((previous) => ({
      ...previous,
      items: previous.items.map((item) =>
        item.id === itemId ? { ...item, lastAccessedAt: now } : item,
      ),
    }));
  };

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      user,
      data,
      authMode,
      toast,
      language,
      setLanguage,
      toggleLanguage,
      theme,
      setTheme,
      toggleTheme,
      t,
      openAuth,
      closeAuth,
      signIn,
      signUp,
      signInDemo,
      signOut,
      addItem,
      updateItem,
      deleteItem,
      resetItemProgress,
      toggleUnit,
      recordQuizAttempt,
      touchItem,
      notify,
    }),
    // Functions close over the latest render's data/user, which is exactly what
    // they should mutate from; rebuilding the memo when those change is intended.
    [ready, user, data, authMode, toast, language, theme, t, notify],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}

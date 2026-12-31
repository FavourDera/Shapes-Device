import { useCallback, useEffect, useState } from 'react';

export interface UserPreferences {
  theme: 'light' | 'dark';
  density: 'comfortable' | 'compact';
  currency: 'NGN' | 'USD';
  defaultCity: string;
  notifyOrders: boolean;
  notifyMerchantOffers: boolean;
  notifyNewDrops: boolean;
  notifyAiReplies: boolean;
  autoplayReels: boolean;
  privacyPublicActivity: boolean;
  dismissedBanner: boolean;
  recentPostIds: string[];
}

const STORAGE_KEY = 'shapes_user_prefs_v1';
const MAX_RECENT_POSTS = 20;

const DEFAULT_PREFS: UserPreferences = {
  theme: 'light',
  density: 'comfortable',
  currency: 'NGN',
  defaultCity: '',
  notifyOrders: true,
  notifyMerchantOffers: true,
  notifyNewDrops: false,
  notifyAiReplies: true,
  autoplayReels: true,
  privacyPublicActivity: false,
  dismissedBanner: false,
  recentPostIds: [],
};

function readStoredPrefs(): UserPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      currency: parsed.currency === 'USD' ? 'USD' : 'NGN',
      recentPostIds: Array.isArray(parsed.recentPostIds)
        ? parsed.recentPostIds.filter((id): id is string => typeof id === 'string').slice(0, MAX_RECENT_POSTS)
        : [],
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function useUserPreferences() {
  const [prefs, setPrefs] = useState<UserPreferences>(readStoredPrefs);

  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs]);

  const updatePref = useCallback(
    <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => {
      setPrefs((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  const toggleTheme = useCallback(() => {
    setPrefs((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const addRecentPost = useCallback((postId: string) => {
    if (!postId) return;
    setPrefs((prev) => {
      const next = [postId, ...prev.recentPostIds.filter((id) => id !== postId)].slice(
        0,
        MAX_RECENT_POSTS,
      );
      return { ...prev, recentPostIds: next };
    });
  }, []);

  const removeRecentPost = useCallback((postId: string) => {
    setPrefs((prev) => ({
      ...prev,
      recentPostIds: prev.recentPostIds.filter((id) => id !== postId),
    }));
  }, []);

  const clearRecentHistory = useCallback(() => {
    setPrefs((prev) => ({ ...prev, recentPostIds: [] }));
  }, []);

  const resetLocalCache = useCallback(() => {
    setPrefs((prev) => ({
      ...DEFAULT_PREFS,
      theme: prev.theme,
      defaultCity: prev.defaultCity,
    }));
  }, []);

  return {
    prefs,
    updatePref,
    toggleTheme,
    addRecentPost,
    removeRecentPost,
    clearRecentHistory,
    resetLocalCache,
  };
}

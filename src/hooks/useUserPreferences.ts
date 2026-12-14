import { useCallback, useEffect, useState } from 'react';

export interface UserPreferences {
  theme: 'light' | 'dark';
  density: 'comfortable' | 'compact';
  defaultCity: string;
  notifyOrders: boolean;
  notifyMerchantOffers: boolean;
  notifyNewDrops: boolean;
}

const STORAGE_KEY = 'shapes_user_prefs_v1';

const DEFAULT_PREFS: UserPreferences = {
  theme: 'light',
  density: 'comfortable',
  defaultCity: '',
  notifyOrders: true,
  notifyMerchantOffers: true,
  notifyNewDrops: false,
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

  return { prefs, updatePref, toggleTheme };
}

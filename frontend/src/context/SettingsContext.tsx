import React, { createContext, useContext, useEffect, useState } from 'react';
import { DEFAULT_OPTIONS, EnhancementOptions } from '../types/resolve';

interface AppPreferences {
  reducedMotion: boolean;
  defaultOptions: EnhancementOptions;
}

interface SettingsContextValue {
  prefs: AppPreferences;
  setReducedMotion: (v: boolean) => void;
  updateDefaultOptions: (patch: Partial<EnhancementOptions>) => void;
  resetDefaults: () => void;
}

const STORAGE_KEY = 'resolve_app_preferences_v1';

const defaultPrefs: AppPreferences = {
  reducedMotion: false,
  defaultOptions: DEFAULT_OPTIONS,
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [prefs, setPrefs] = useState<AppPreferences>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppPreferences>;
        return {
          reducedMotion: Boolean(parsed.reducedMotion),
          defaultOptions: { ...DEFAULT_OPTIONS, ...(parsed.defaultOptions ?? {}) },
        };
      }
    } catch {
      // ignore storage error
    }
    return defaultPrefs;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    if (prefs.reducedMotion) {
      document.documentElement.classList.add('reduce-motion');
    } else {
      document.documentElement.classList.remove('reduce-motion');
    }
  }, [prefs]);

  const setReducedMotion = (reducedMotion: boolean) =>
    setPrefs((prev) => ({ ...prev, reducedMotion }));

  const updateDefaultOptions = (patch: Partial<EnhancementOptions>) =>
    setPrefs((prev) => ({
      ...prev,
      defaultOptions: { ...prev.defaultOptions, ...patch },
    }));

  const resetDefaults = () => setPrefs(defaultPrefs);

  return (
    <SettingsContext.Provider
      value={{ prefs, setReducedMotion, updateDefaultOptions, resetDefaults }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}

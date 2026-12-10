import { useEffect, useState } from 'react';
import { AppState } from '../types';
import { createInitialState } from '../data/seed';

const STORAGE_KEY = 'vendix_focus_state_v1';

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const defaults = createInitialState();
    return {
      ...defaults,
      ...parsed,
      monthlyGoal: { ...defaults.monthlyGoal, ...(parsed.monthlyGoal || {}) },
      quickss: { ...defaults.quickss, ...(parsed.quickss || {}) },
    };
  } catch {
    return createInitialState();
  }
}

export function useAppStore() {
  const [state, setState] = useState<AppState>(() => loadState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vendix-focus-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importBackup = async (file: File): Promise<boolean> => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<AppState>;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.tasks)) {
        return false;
      }
      const defaults = createInitialState();
      setState({
        ...defaults,
        ...parsed,
        monthlyGoal: { ...defaults.monthlyGoal, ...(parsed.monthlyGoal || {}) },
        quickss: { ...defaults.quickss, ...(parsed.quickss || {}) },
      });
      return true;
    } catch {
      return false;
    }
  };

  const resetDemo = () => {
    setState(createInitialState());
  };

  return { state, setState, exportBackup, importBackup, resetDemo };
}

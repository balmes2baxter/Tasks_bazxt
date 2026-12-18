import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from '../types';
import { createInitialState } from '../data/seed';
import {
  CloudStateSlice,
  fetchCloudState,
  pushFullStateToCloud,
  syncDiffToCloud,
} from '../lib/cloudSync';

const STORAGE_KEY = 'vendix_focus_simple_v2';

export type SyncStatus = 'syncing' | 'saved' | 'offline' | 'error';

function loadLocalState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const defaults = createInitialState();
    return {
      ...defaults,
      ...parsed,
      target: { ...defaults.target, ...(parsed.target || {}) },
      contract: { ...defaults.contract, ...(parsed.contract || {}) },
      notifications: { ...defaults.notifications, ...(parsed.notifications || {}) },
    };
  } catch {
    return createInitialState();
  }
}

function toCloudSlice(s: AppState): CloudStateSlice {
  return {
    target: s.target,
    contract: s.contract,
    tasks: s.tasks,
    notes: s.notes,
    payments: s.payments,
    transport: s.transport,
    clients: s.clients,
  };
}

export function useAppStore() {
  const [state, setState] = useState<AppState>(() => loadLocalState());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('syncing');

  const cloudReadyRef = useRef(false);
  const lastSyncedRef = useRef<CloudStateSlice>(toCloudSlice(state));
  const suppressNextPushRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);

  const pullFromCloud = useCallback(async (seedIfEmpty = false) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncStatus('offline');
      return false;
    }
    setSyncStatus('syncing');
    try {
      const remote = await fetchCloudState();
      if (remote) {
        suppressNextPushRef.current = true;
        lastSyncedRef.current = remote;
        setState((prev) => ({
          ...prev,
          ...remote,
        }));
        cloudReadyRef.current = true;
        setSyncStatus('saved');
        return true;
      }

      if (seedIfEmpty) {
        const currentSlice = lastSyncedRef.current;
        await pushFullStateToCloud(currentSlice);
        cloudReadyRef.current = true;
        setSyncStatus('saved');
        return true;
      }

      cloudReadyRef.current = true;
      setSyncStatus('saved');
      return true;
    } catch {
      setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
      return false;
    }
  }, []);

  // Initial load from Supabase on mount
  useEffect(() => {
    void pullFromCloud(true);
  }, [pullFromCloud]);

  // Re-pull when returning to tab or reconnecting
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && cloudReadyRef.current) {
        void pullFromCloud(false);
      }
    };
    const onOnline = () => {
      void pullFromCloud(false);
    };
    const onOffline = () => setSyncStatus('offline');

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [pullFromCloud]);

  // Persist locally & push diffs to Supabase
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }

    if (suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      return;
    }

    if (!cloudReadyRef.current) {
      lastSyncedRef.current = toCloudSlice(state);
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncStatus('offline');
      return;
    }

    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }

    const nextSlice = toCloudSlice(state);
    setSyncStatus('syncing');

    debounceTimerRef.current = window.setTimeout(async () => {
      try {
        await syncDiffToCloud(lastSyncedRef.current, nextSlice);
        lastSyncedRef.current = nextSlice;
        setSyncStatus('saved');
      } catch {
        setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
      }
    }, 280);

    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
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
    a.download = `vendix-focus-${new Date().toISOString().slice(0, 10)}.json`;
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
      const merged: AppState = {
        ...defaults,
        ...parsed,
        target: { ...defaults.target, ...(parsed.target || {}) },
        contract: { ...defaults.contract, ...(parsed.contract || {}) },
        notifications: { ...defaults.notifications, ...(parsed.notifications || {}) },
      };
      setState(merged);
      return true;
    } catch {
      return false;
    }
  };

  return {
    state,
    setState,
    syncStatus,
    refreshFromCloud: () => pullFromCloud(false),
    exportBackup,
    importBackup,
  };
}

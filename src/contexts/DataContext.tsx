import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { fetchAppData, resetDemoStore } from '@/services/dataService';
import type { AppDataSnapshot } from '@/types';

interface DataContextValue {
  data: AppDataSnapshot | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  resetDemoData: () => Promise<void>;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [data, setData] = useState<AppDataSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setData(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const snapshot = await fetchAppData(user);
      setData(snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load application data.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const resetDemoData = useCallback(async () => {
    resetDemoStore();
    await refresh();
  }, [refresh]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <DataContext.Provider value={{ data, loading, error, refresh, resetDemoData }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const DatasetContext = createContext(null);
const STORAGE_KEY = 'strata_active_dataset_id';

export function DatasetProvider({ children }) {
  const { user } = useAuth();
  const [datasets, setDatasets] = useState([]);
  const [activeDatasetId, setActiveDatasetId] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? Number(saved) : null;
    } catch {
      return null;
    }
  });
  const [loadingDatasets, setLoadingDatasets] = useState(false);

  const refreshDatasets = useCallback(async (preferredId = null) => {
    setLoadingDatasets(true);
    try {
      const { data } = await api.get('/api/datasets');
      const items = Array.isArray(data?.items) ? data.items : [];
      setDatasets(items);

      if (items.length === 0) {
        setActiveDatasetId(null);
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch {}
        return [];
      }

      const candidateId = preferredId ?? (() => {
        try {
          const saved = localStorage.getItem(STORAGE_KEY);
          return saved ? Number(saved) : null;
        } catch {
          return null;
        }
      })();

      const match = items.find((d) => d.id === Number(candidateId));
      const next = match || items.find((d) => d.is_default) || items[0];

      setActiveDatasetId(next.id);
      try {
        localStorage.setItem(STORAGE_KEY, String(next.id));
      } catch {}
      return items;
    } catch {
      return [];
    } finally {
      setLoadingDatasets(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      refreshDatasets();
    }
  }, [user, refreshDatasets]);

  const switchDataset = useCallback((id) => {
    const numId = Number(id);
    if (!numId) {
      setActiveDatasetId(null);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {}
      return;
    }
    setActiveDatasetId(numId);
    try {
      localStorage.setItem(STORAGE_KEY, String(numId));
    } catch {}
  }, []);

  const activeDataset = datasets.find((d) => d.id === activeDatasetId) || datasets[0] || null;

  return (
    <DatasetContext.Provider
      value={{
        datasets,
        activeDataset,
        activeDatasetId: activeDataset?.id ?? null,
        loadingDatasets,
        refreshDatasets,
        switchDataset,
      }}
    >
      {children}
    </DatasetContext.Provider>
  );
}

export const useDataset = () => useContext(DatasetContext);
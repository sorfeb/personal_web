'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useMountEffect } from '../hooks/useMountEffect';

interface VolumeContextProps {
  /** 0 to 1. */
  volume: number;
  setVolume: (volume: number) => void;
}

const VolumeContext = createContext<VolumeContextProps | undefined>(undefined);

const STORAGE_KEY = 'sorosfebria-volume';

/** Quiet, because a page that makes noise should not startle anyone. */
const DEFAULT_VOLUME = 0.2;

const readSavedVolume = (): number | null => {
  try {
    const saved = parseFloat(localStorage.getItem(STORAGE_KEY) ?? '');
    return saved >= 0 && saved <= 1 ? saved : null;
  } catch {
    return null;
  }
};

export const VolumeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [volume, setCurrent] = useState(DEFAULT_VOLUME);

  // After mounting, because the server cannot know it.
  useMountEffect(() => {
    const saved = readSavedVolume();
    if (saved !== null) setCurrent(saved);
  });

  const setVolume = useCallback((next: number) => {
    setCurrent(next);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // It lasts until the page is reloaded.
    }
  }, []);

  const value = useMemo(() => ({ volume, setVolume }), [volume, setVolume]);

  return <VolumeContext.Provider value={value}>{children}</VolumeContext.Provider>;
};

export const useVolume = (): VolumeContextProps => {
  const context = useContext(VolumeContext);
  if (!context) {
    throw new Error('useVolume must be used within a VolumeProvider');
  }
  return context;
};

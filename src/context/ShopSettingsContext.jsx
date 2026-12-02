/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { hashPin, isHashedPin, verifyPinHash } from '../utils/pinCrypto';

const ShopSettingsContext = createContext(null);
const SETTINGS_STORAGE_KEY = 'minimal_site_shop_settings';
const UNLOCKED_SESSION_KEY = 'minimal_site_unlocked_pages';

const DEFAULT_SETTINGS = {
  // Public Visibility Toggles (Shop Owner Control)
  monitoringPublic: false,      // Order Monitoring: false = Internal Staff Only, true = Public
  customerPagePublic: true,     // Customer POS / Reservations: false = Internal Staff Only, true = Public
  
  // Staff PIN Protection (Optional Security)
  pinEnabled: false,            // Enable/disable 4-to-6 digit security PIN
  staffPin: '',
  protectedPages: ['monitoring', 'analytics', 'pos-staff', 'discount', 'catalog-add'], // Page & feature keys guarded by PIN
  
  // Operational Preferences
  operatingMode: 'OPEN',        // 'OPEN' | 'BUSY' | 'PAUSED'
  soundAlerts: true,
  autoConfirmOrders: false,
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = { ...fallback, ...JSON.parse(raw) };
    // Auto-migrate legacy plaintext staffPin to salted SHA-256 hash
    if (parsed.staffPin && !isHashedPin(parsed.staffPin)) {
      parsed.staffPin = hashPin(parsed.staffPin);
      localStorage.setItem(key, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded or private browsing
  }
}

export function ShopSettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => readStorage(SETTINGS_STORAGE_KEY, DEFAULT_SETTINGS));
  
  // Session-based unlocked pages (clears when browser session reloads or owner locks)
  const [unlockedPages, setUnlockedPages] = useState(() => {
    try {
      const saved = sessionStorage.getItem(UNLOCKED_SESSION_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Sync settings to localStorage whenever changed
  useEffect(() => {
    writeStorage(SETTINGS_STORAGE_KEY, settings);
  }, [settings]);

  // Sync session unlocks to sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(UNLOCKED_SESSION_KEY, JSON.stringify(unlockedPages));
    } catch {
      // Ignore sessionStorage issues
    }
  }, [unlockedPages]);

  // Update one or more settings fields
  const updateSettings = useCallback((updates) => {
    setSettings((prev) => {
      const next = { ...prev, ...updates };
      writeStorage(SETTINGS_STORAGE_KEY, next);
      return next;
    });
  }, []);

  // Set new PIN (validates 4 to 6 numeric digits, stores salted SHA-256 hash)
  const setStaffPin = useCallback((newPin) => {
    const cleaned = String(newPin || '').trim();
    if (!/^\d{4,6}$/.test(cleaned)) {
      return { error: 'PIN must be between 4 and 6 numeric digits.' };
    }
    updateSettings({ staffPin: hashPin(cleaned) });
    return { success: true };
  }, [updateSettings]);

  // Check if a PIN input matches the active staffPin
  const verifyPin = useCallback((inputPin) => {
    return verifyPinHash(inputPin, settings.staffPin);
  }, [settings.staffPin]);

  // Check if a page requires PIN and whether it's currently unlocked
  const isPageLocked = useCallback((pageKey) => {
    if (!settings.pinEnabled || !settings.staffPin) return false;
    if (!settings.protectedPages.includes(pageKey)) return false;
    return !unlockedPages.includes(pageKey);
  }, [settings.pinEnabled, settings.staffPin, settings.protectedPages, unlockedPages]);

  // Unlock a specific page for this session after valid PIN
  const unlockPageWithPin = useCallback((pageKey, inputPin) => {
    if (verifyPin(inputPin)) {
      setUnlockedPages((prev) => (prev.includes(pageKey) ? prev : [...prev, pageKey]));
      return true;
    }
    return false;
  }, [verifyPin]);

  // Lock a page or reset all session unlocks
  const lockPage = useCallback((pageKey) => {
    setUnlockedPages((prev) => prev.filter((k) => k !== pageKey));
  }, []);

  const lockAllPages = useCallback(() => {
    setUnlockedPages([]);
    try {
      sessionStorage.removeItem(UNLOCKED_SESSION_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const value = useMemo(() => ({
    settings,
    updateSettings,
    setStaffPin,
    verifyPin,
    isPageLocked,
    unlockPageWithPin,
    lockPage,
    lockAllPages,
    unlockedPages,
  }), [settings, updateSettings, setStaffPin, verifyPin, isPageLocked, unlockPageWithPin, lockPage, lockAllPages, unlockedPages]);

  return (
    <ShopSettingsContext.Provider value={value}>
      {children}
    </ShopSettingsContext.Provider>
  );
}

export function useShopSettings() {
  const context = useContext(ShopSettingsContext);
  if (!context) {
    throw new Error('useShopSettings must be used within a ShopSettingsProvider');
  }
  return context;
}

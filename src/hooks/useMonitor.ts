import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App } from '@capacitor/app';
import { MonitorEngine, type EngineCallbacks } from '../services/monitor';
import {
  checkNotificationPermission,
  requestNotificationPermission,
  type PermissionValue,
} from '../services/notifications';
import {
  defaultAlertStates,
  defaultConfig,
  loadAlertStates,
  loadConfig,
  loadEvents,
  loadHistory,
  saveAlertStates,
  saveConfig,
  saveEvents,
  saveHistory,
} from '../services/storage';
import type {
  AlertEvent,
  AlertRange,
  AlertState,
  AppConfig,
  PriceHistory,
  PriceInfo,
  TokenConfig,
  TokenId,
} from '../types';

const EMPTY_PRICES: Record<TokenId, PriceInfo | null> = { Dev: null, TB: null, WIUM: null };
const EMPTY_HISTORY: PriceHistory = { Dev: [], TB: [], WIUM: [] };

export function useMonitor() {
  const [config, setConfig] = useState<AppConfig>(defaultConfig);
  const [prices, setPrices] = useState<Record<TokenId, PriceInfo | null>>(EMPTY_PRICES);
  const [history, setHistory] = useState<PriceHistory>(EMPTY_HISTORY);
  const [events, setEvents] = useState<AlertEvent[]>([]);
  const [running, setRunning] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [permission, setPermission] = useState<PermissionValue>('prompt');
  const [errors, setErrors] = useState<Partial<Record<TokenId, string>>>({});
  const [lastTick, setLastTick] = useState<number | null>(null);

  const engineRef = useRef<MonitorEngine | null>(null);
  const configRef = useRef<AppConfig>(config);
  const statesRef = useRef<Record<TokenId, AlertState>>(defaultAlertStates());
  const eventsRef = useRef<AlertEvent[]>([]);
  const historyRef = useRef<PriceHistory>(EMPTY_HISTORY);
  const appListenerRef = useRef<{ remove: () => void } | null>(null);

  const callbacks = useMemo<EngineCallbacks>(
    () => ({
      onPrice: (id, info) => {
        setPrices((prev) => ({ ...prev, [id]: info }));
        setErrors((prev) => ({ ...prev, [id]: undefined }));
        setLastTick(Date.now());
        const nextHistory: PriceHistory = {
          ...historyRef.current,
          [id]: [...historyRef.current[id], { p: info.price, t: info.updatedAt }].slice(-120),
        };
        historyRef.current = nextHistory;
        setHistory(nextHistory);
        void saveHistory(nextHistory);
      },
      onError: (id, message) => {
        setErrors((prev) => ({ ...prev, [id]: message }));
      },
      onAlert: (event) => {
        const next = [event, ...eventsRef.current].slice(0, 100);
        eventsRef.current = next;
        setEvents(next);
        void saveEvents(next);
      },
    }),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [cfg, states, evts, hist, perm] = await Promise.all([
        loadConfig(),
        loadAlertStates(),
        loadEvents(),
        loadHistory(),
        checkNotificationPermission(),
      ]);
      if (cancelled) return;
      const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 700;
      const resolvedConfig: AppConfig = isNarrow ? { ...cfg, sidebarCollapsed: true } : cfg;
      configRef.current = resolvedConfig;
      statesRef.current = states;
      eventsRef.current = evts;
      historyRef.current = hist;
      setConfig(resolvedConfig);
      setEvents(evts);
      setHistory(hist);
      setPermission(perm);
      setHydrated(true);
      const engine = new MonitorEngine(states);
      engineRef.current = engine;
      engine.start(resolvedConfig, callbacks);
      setRunning(true);
    })();
    return () => {
      cancelled = true;
      engineRef.current?.stop();
      engineRef.current = null;
    };
  }, [callbacks]);

  useEffect(() => {
    configRef.current = config;
    if (!hydrated) return;
    void saveConfig(config);
    engineRef.current?.updateConfig(config);
  }, [config, hydrated]);

  useEffect(() => {
    let disposed = false;
    void App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        void engineRef.current?.pollNow();
        void checkNotificationPermission().then(setPermission);
      } else {
        void saveHistory(historyRef.current);
      }
    })
      .then((handle) => {
        if (disposed) {
          handle.remove();
          return;
        }
        appListenerRef.current = handle;
      })
      .catch(() => undefined);

    const onVisible = () => {
      if (document.visibilityState === 'visible') void engineRef.current?.pollNow();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      disposed = true;
      appListenerRef.current?.remove();
      appListenerRef.current = null;
      document.removeEventListener('visibilitychange', onVisible);
      void saveHistory(historyRef.current);
    };
  }, []);

  const updateToken = useCallback((id: TokenId, patch: Partial<TokenConfig>) => {
    setConfig((prev) => ({
      ...prev,
      tokens: { ...prev.tokens, [id]: { ...prev.tokens[id], ...patch } },
    }));
  }, []);

  const updateRange = useCallback(
    (id: TokenId, side: 'buy' | 'sell', patch: Partial<AlertRange>) => {
      setConfig((prev) => {
        const current = prev.tokens[id];
        return {
          ...prev,
          tokens: {
            ...prev.tokens,
            [id]: { ...current, [side]: { ...current[side], ...patch } },
          },
        };
      });
    },
    [],
  );

  const setPollInterval = useCallback((ms: number) => {
    setConfig((prev) => ({ ...prev, pollIntervalMs: ms }));
  }, []);

  const setCooldown = useCallback((minutes: number) => {
    setConfig((prev) => ({ ...prev, cooldownMinutes: minutes }));
  }, []);

  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setConfig((prev) => ({ ...prev, sidebarCollapsed: collapsed }));
  }, []);

  const resetConfig = useCallback(() => {
    statesRef.current = defaultAlertStates();
    engineRef.current?.updateStates(statesRef.current);
    void saveAlertStates(statesRef.current);
    setConfig(defaultConfig());
  }, []);

  const toggleRunning = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.isRunning) {
      engine.stop();
      setRunning(false);
    } else {
      engine.start(configRef.current, callbacks);
      setRunning(true);
    }
  }, [callbacks]);

  const clearEvents = useCallback(() => {
    eventsRef.current = [];
    setEvents([]);
    void saveEvents([]);
  }, []);

  const pollNow = useCallback(() => {
    void engineRef.current?.pollNow();
  }, []);

  const requestPermission = useCallback(async () => {
    const value = await requestNotificationPermission();
    setPermission(value);
    return value;
  }, []);

  return {
    config,
    prices,
    history,
    events,
    running,
    hydrated,
    permission,
    errors,
    lastTick,
    updateToken,
    updateRange,
    setPollInterval,
    setCooldown,
    setSidebarCollapsed,
    resetConfig,
    toggleRunning,
    pollNow,
    clearEvents,
    requestPermission,
  };
}

export type MonitorState = ReturnType<typeof useMonitor>;

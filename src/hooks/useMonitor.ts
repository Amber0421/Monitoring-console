import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App } from '@capacitor/app';
import { isAndroid, startBackgroundMonitor, stopBackgroundMonitor } from '../services/background';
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
  AlertRule,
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
      void stopBackgroundMonitor();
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

  // 关闭保活开关或暂停监控时，立即停止原生前台服务
  useEffect(() => {
    if (!hydrated) return;
    if (!config.foregroundService || !running) void stopBackgroundMonitor();
  }, [config.foregroundService, running, hydrated]);

  const resumeFromBackground = useCallback(async (disposed: boolean) => {
    await stopBackgroundMonitor();
    const latest = await loadAlertStates();
    if (disposed) return;
    statesRef.current = latest;
    engineRef.current?.updateStates(latest);
    void engineRef.current?.pollNow();
    void checkNotificationPermission().then(setPermission);
  }, []);

  useEffect(() => {
    let disposed = false;
    void App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        void resumeFromBackground(disposed);
      } else {
        void saveHistory(historyRef.current);
        if (configRef.current.foregroundService && engineRef.current?.isRunning) {
          void startBackgroundMonitor(true);
        }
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

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void resumeFromBackground(disposed);
      } else if (configRef.current.foregroundService && engineRef.current?.isRunning) {
        void startBackgroundMonitor(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      appListenerRef.current?.remove();
      appListenerRef.current = null;
      document.removeEventListener('visibilitychange', onVisibility);
      void saveHistory(historyRef.current);
    };
  }, [resumeFromBackground]);

  const updateToken = useCallback((id: TokenId, patch: Partial<TokenConfig>) => {
    setConfig((prev) => ({
      ...prev,
      tokens: { ...prev.tokens, [id]: { ...prev.tokens[id], ...patch } },
    }));
  }, []);

  const updateRange = useCallback(
    (id: TokenId, side: 'buy' | 'sell', patch: Partial<AlertRule>) => {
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

  const setCooldown = useCallback((minutes: number) => {
    setConfig((prev) => ({ ...prev, cooldownMinutes: minutes }));
  }, []);

  const setForegroundService = useCallback((enabled: boolean) => {
    setConfig((prev) => ({ ...prev, foregroundService: enabled }));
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
      void stopBackgroundMonitor();
      setRunning(false);
    } else {
      engine.start(configRef.current, callbacks);
      setRunning(true);
      if (document.visibilityState === 'hidden' && configRef.current.foregroundService) {
        void startBackgroundMonitor(true);
      }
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
    foregroundAvailable: isAndroid(),
    updateToken,
    updateRange,
    setCooldown,
    setForegroundService,
    setSidebarCollapsed,
    resetConfig,
    toggleRunning,
    pollNow,
    clearEvents,
    requestPermission,
  };
}

export type MonitorState = ReturnType<typeof useMonitor>;

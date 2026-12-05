import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App } from '@capacitor/app';
import { analyzeHour, hourStartOf } from '../services/analysis';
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
  loadAnalyses,
  loadConfig,
  loadEvents,
  loadHistory,
  loadHourBuckets,
  saveAlertStates,
  saveAnalyses,
  saveConfig,
  saveEvents,
  saveHistory,
  saveHourBuckets,
} from '../services/storage';
import type {
  AlertEvent,
  AlertRule,
  AlertState,
  AppConfig,
  HourBuckets,
  HourlyAnalysis,
  PriceHistory,
  PriceInfo,
  TokenConfig,
  TokenId,
} from '../types';

const EMPTY_PRICES: Record<TokenId, PriceInfo | null> = { Dev: null, TB: null, WIUM: null };
const EMPTY_HISTORY: PriceHistory = { Dev: [], TB: [], WIUM: [] };
const EMPTY_BUCKETS: HourBuckets = {
  Dev: { hourStart: 0, prices: [] },
  TB: { hourStart: 0, prices: [] },
  WIUM: { hourStart: 0, prices: [] },
};

export function useMonitor() {
  const [config, setConfig] = useState<AppConfig>(defaultConfig);
  const [prices, setPrices] = useState<Record<TokenId, PriceInfo | null>>(EMPTY_PRICES);
  const [history, setHistory] = useState<PriceHistory>(EMPTY_HISTORY);
  const [events, setEvents] = useState<AlertEvent[]>([]);
  const [analyses, setAnalyses] = useState<HourlyAnalysis[]>([]);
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
  const analysesRef = useRef<HourlyAnalysis[]>([]);
  const bucketsRef = useRef<HourBuckets>(EMPTY_BUCKETS);
  const appListenerRef = useRef<{ remove: () => void } | null>(null);

  /** 把每个采样价写入当前小时桶；跨小时时结算上一小时并持久化报告 */
  const ingestPrice = useCallback((id: TokenId, price: number, at: number) => {
    const hour = hourStartOf(at);
    const bucket = bucketsRef.current[id];
    let settled: HourlyAnalysis | null = null;
    let nextBucket = bucket;

    if (bucket.hourStart !== hour) {
      settled = analyzeHour(id, bucket);
      nextBucket = { hourStart: hour, prices: [price] };
    } else {
      nextBucket = { hourStart: bucket.hourStart, prices: [...bucket.prices, price].slice(-4000) };
    }

    bucketsRef.current = { ...bucketsRef.current, [id]: nextBucket };
    void saveHourBuckets(bucketsRef.current);

    if (settled) {
      const next = [settled, ...analysesRef.current]
        .filter((item, index, list) => list.findIndex((candidate) => candidate.id === item.id) === index)
        .slice(0, 504);
      analysesRef.current = next;
      setAnalyses(next);
      void saveAnalyses(next);
    }
  }, []);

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
        ingestPrice(id, info.price, info.updatedAt || Date.now());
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
    [ingestPrice],
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [cfg, states, evts, hist, perm, savedAnalyses, savedBuckets] = await Promise.all([
        loadConfig(),
        loadAlertStates(),
        loadEvents(),
        loadHistory(),
        checkNotificationPermission(),
        loadAnalyses(),
        loadHourBuckets(),
      ]);
      if (cancelled) return;
      const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 700;
      const resolvedConfig: AppConfig = isNarrow ? { ...cfg, sidebarCollapsed: true } : cfg;
      configRef.current = resolvedConfig;
      statesRef.current = states;
      eventsRef.current = evts;
      historyRef.current = hist;
      analysesRef.current = savedAnalyses;
      bucketsRef.current = savedBuckets;
      setConfig(resolvedConfig);
      setEvents(evts);
      setHistory(hist);
      setAnalyses(savedAnalyses);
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
    const [latestStates, latestAnalyses, latestBuckets] = await Promise.all([
      loadAlertStates(),
      loadAnalyses(),
      loadHourBuckets(),
    ]);
    if (disposed) return;
    statesRef.current = latestStates;
    analysesRef.current = latestAnalyses;
    bucketsRef.current = latestBuckets;
    engineRef.current?.updateStates(latestStates);
    setAnalyses(latestAnalyses);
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

  const setCooldownEnabled = useCallback((enabled: boolean) => {
    setConfig((prev) => ({ ...prev, cooldownEnabled: enabled }));
  }, []);

  const setForegroundService = useCallback((enabled: boolean) => {
    setConfig((prev) => ({ ...prev, foregroundService: enabled }));
  }, []);

  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setConfig((prev) => ({ ...prev, sidebarCollapsed: collapsed }));
  }, []);

  const resetConfig = useCallback(() => {
    statesRef.current = defaultAlertStates();
    analysesRef.current = [];
    bucketsRef.current = {
      Dev: { hourStart: 0, prices: [] },
      TB: { hourStart: 0, prices: [] },
      WIUM: { hourStart: 0, prices: [] },
    };
    engineRef.current?.updateStates(statesRef.current);
    void saveAlertStates(statesRef.current);
    void saveAnalyses([]);
    void saveHourBuckets(bucketsRef.current);
    setAnalyses([]);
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
    analyses,
    hourBuckets: bucketsRef.current,
    running,
    hydrated,
    permission,
    errors,
    lastTick,
    foregroundAvailable: isAndroid(),
    updateToken,
    updateRange,
    setCooldown,
    setCooldownEnabled,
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

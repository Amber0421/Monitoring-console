import { Preferences } from '@capacitor/preferences';
import { POLL_INTERVAL_MS } from './rules';
import type {
  AlertEvent,
  AlertRule,
  AlertState,
  AppConfig,
  HourBuckets,
  HourlyAnalysis,
  PriceHistory,
  TokenConfig,
  TokenId,
} from '../types';

const CFG_KEY = 'devium-monitor.config.v1';
const STATE_KEY = 'devium-monitor.alertState.v1';
const EVENTS_KEY = 'devium-monitor.events.v1';
const HISTORY_KEY = 'devium-monitor.priceHistory.v1';
const ANALYSIS_KEY = 'devium-monitor.hourlyAnalysis.v1';
const HOUR_TICKS_KEY = 'devium-monitor.hourTicks.v1';

interface SecureLike {
  getSecret(options: { key: string }): Promise<{ value: string | null }>;
  setSecret(options: { key: string; value: string }): Promise<void>;
}

/**
 * 原生端优先使用安全存储插件（Keychain / EncryptedSharedPreferences）。
 * 未安装该插件时降级到 Capacitor Preferences（原生为沙盒化平台存储）。
 */
function secureStore(): SecureLike | null {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean; Plugins?: Record<string, unknown> } })
    .Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  const candidate = cap.Plugins?.SecureStorage as SecureLike | undefined;
  if (typeof candidate?.getSecret !== 'function' || typeof candidate?.setSecret !== 'function') return null;
  return candidate;
}

async function readRaw(key: string): Promise<string | null> {
  const secure = secureStore();
  if (secure) {
    try {
      const result = await secure.getSecret({ key });
      if (result.value != null) return result.value;
    } catch {
      // 安全存储不可用则走 Preferences
    }
  }
  const { value } = await Preferences.get({ key });
  return value ?? null;
}

async function writeRaw(key: string, value: string): Promise<void> {
  const secure = secureStore();
  if (secure) {
    try {
      await secure.setSecret({ key, value });
      return;
    } catch {
      // 安全存储不可用则走 Preferences
    }
  }
  await Preferences.set({ key, value });
}

function parse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function defaultConfig(): AppConfig {
  const token = (): TokenConfig => ({
    enabled: true,
    buy: { enabled: false, threshold: '' },
    sell: { enabled: false, threshold: '' },
  });
  return {
    tokens: { Dev: token(), TB: token(), WIUM: token() },
    pollIntervalMs: POLL_INTERVAL_MS,
    cooldownMinutes: 15,
    cooldownEnabled: true,
    sidebarCollapsed: false,
    foregroundService: true,
  };
}

/** 兼容旧版区间配置：buy 取 min，sell 取 max。 */
function normalizeRule(raw: unknown, legacyField: 'min' | 'max'): AlertRule {
  if (!raw || typeof raw !== 'object') return { enabled: false, threshold: '' };
  const item = raw as Record<string, unknown>;
  const threshold =
    typeof item.threshold === 'string'
      ? item.threshold
      : typeof item[legacyField] === 'string'
        ? (item[legacyField] as string)
        : '';
  return { enabled: Boolean(item.enabled), threshold };
}

function normalizeToken(raw: unknown): TokenConfig {
  const base = defaultConfig().tokens.Dev;
  if (!raw || typeof raw !== 'object') return base;
  const item = raw as Record<string, unknown>;
  return {
    enabled: typeof item.enabled === 'boolean' ? item.enabled : base.enabled,
    buy: normalizeRule(item.buy, 'min'),
    sell: normalizeRule(item.sell, 'max'),
  };
}

export function defaultAlertStates(): Record<TokenId, AlertState> {
  return { Dev: {}, TB: {}, WIUM: {} };
}

const EMPTY_HISTORY: PriceHistory = { Dev: [], TB: [], WIUM: [] };

const TOKEN_IDS: TokenId[] = ['Dev', 'TB', 'WIUM'];

export async function loadConfig(): Promise<AppConfig> {
  const saved = parse<Partial<AppConfig>>(await readRaw(CFG_KEY), {});
  const base = defaultConfig();
  const rawTokens = (saved.tokens ?? {}) as Partial<Record<TokenId, unknown>>;
  return {
    ...base,
    ...saved,
    tokens: {
      Dev: normalizeToken(rawTokens.Dev),
      TB: normalizeToken(rawTokens.TB),
      WIUM: normalizeToken(rawTokens.WIUM),
    },
    pollIntervalMs: POLL_INTERVAL_MS,
    cooldownEnabled:
      typeof saved.cooldownEnabled === 'boolean' ? saved.cooldownEnabled : base.cooldownEnabled,
    foregroundService:
      typeof saved.foregroundService === 'boolean' ? saved.foregroundService : base.foregroundService,
  };
}

export async function saveConfig(config: AppConfig): Promise<void> {
  await writeRaw(CFG_KEY, JSON.stringify(config));
}

export async function loadAlertStates(): Promise<Record<TokenId, AlertState>> {
  const saved = parse<Partial<Record<TokenId, AlertState>>>(await readRaw(STATE_KEY), {});
  return { ...defaultAlertStates(), ...saved };
}

export async function saveAlertStates(states: Record<TokenId, AlertState>): Promise<void> {
  await writeRaw(STATE_KEY, JSON.stringify(states));
}

export async function loadEvents(): Promise<AlertEvent[]> {
  return parse<AlertEvent[]>(await readRaw(EVENTS_KEY), []);
}

export async function saveEvents(events: AlertEvent[]): Promise<void> {
  await writeRaw(EVENTS_KEY, JSON.stringify(events.slice(0, 100)));
}

export async function loadHistory(): Promise<PriceHistory> {
  const saved = parse<PriceHistory>(await readRaw(HISTORY_KEY), EMPTY_HISTORY);
  return { Dev: saved.Dev ?? [], TB: saved.TB ?? [], WIUM: saved.WIUM ?? [] };
}

export async function saveHistory(history: PriceHistory): Promise<void> {
  const trimmed: PriceHistory = {
    Dev: history.Dev.slice(-120),
    TB: history.TB.slice(-120),
    WIUM: history.WIUM.slice(-120),
  };
  await writeRaw(HISTORY_KEY, JSON.stringify(trimmed));
}

export async function loadAnalyses(): Promise<HourlyAnalysis[]> {
  const saved = parse<HourlyAnalysis[]>(await readRaw(ANALYSIS_KEY), []);
  return Array.isArray(saved) ? saved : [];
}

export async function saveAnalyses(analyses: HourlyAnalysis[]): Promise<void> {
  await writeRaw(ANALYSIS_KEY, JSON.stringify(analyses.slice(0, 504)));
}

export async function loadHourBuckets(): Promise<HourBuckets> {
  const saved = parse<Partial<HourBuckets>>(await readRaw(HOUR_TICKS_KEY), {});
  const result: HourBuckets = {
    Dev: { hourStart: 0, prices: [] },
    TB: { hourStart: 0, prices: [] },
    WIUM: { hourStart: 0, prices: [] },
  };
  for (const id of TOKEN_IDS) {
    const item = saved[id];
    if (item && typeof item.hourStart === 'number' && Array.isArray(item.prices)) {
      result[id] = {
        hourStart: item.hourStart,
        prices: item.prices.filter((value) => Number.isFinite(value)).slice(-4000),
      };
    }
  }
  return result;
}

export async function saveHourBuckets(buckets: HourBuckets): Promise<void> {
  await writeRaw(HOUR_TICKS_KEY, JSON.stringify(buckets));
}

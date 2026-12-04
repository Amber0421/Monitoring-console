import { Preferences } from '@capacitor/preferences';
import type { AlertEvent, AlertState, AppConfig, PriceHistory, TokenId } from '../types';

const CFG_KEY = 'devium-monitor.config.v1';
const STATE_KEY = 'devium-monitor.alertState.v1';
const EVENTS_KEY = 'devium-monitor.events.v1';
const HISTORY_KEY = 'devium-monitor.priceHistory.v1';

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
  const token = () => ({
    enabled: true,
    buy: { enabled: false, min: '', max: '' },
    sell: { enabled: false, min: '', max: '' },
  });
  return {
    tokens: { Dev: token(), TB: token(), WIUM: token() },
    pollIntervalMs: 30_000,
    cooldownMinutes: 15,
    sidebarCollapsed: false,
  };
}

export function defaultAlertStates(): Record<TokenId, AlertState> {
  return { Dev: {}, TB: {}, WIUM: {} };
}

const EMPTY_HISTORY: PriceHistory = { Dev: [], TB: [], WIUM: [] };

export async function loadConfig(): Promise<AppConfig> {
  const saved = parse<Partial<AppConfig>>(await readRaw(CFG_KEY), {});
  const base = defaultConfig();
  return {
    ...base,
    ...saved,
    tokens: {
      Dev: { ...base.tokens.Dev, ...(saved.tokens?.Dev ?? {}) },
      TB: { ...base.tokens.TB, ...(saved.tokens?.TB ?? {}) },
      WIUM: { ...base.tokens.WIUM, ...(saved.tokens?.WIUM ?? {}) },
    },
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

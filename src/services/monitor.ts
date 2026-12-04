import { TOKEN_LIST } from '../data/tokens';
import { fetchPrice } from './api';
import { sendAlertNotification } from './notifications';
import { hitThreshold, POLL_INTERVAL_MS } from './rules';
import { saveAlertStates } from './storage';
import type {
  AlertEvent,
  AlertState,
  AlertType,
  AppConfig,
  PriceInfo,
  TokenConfig,
  TokenId,
} from '../types';

export interface EngineCallbacks {
  onPrice: (id: TokenId, info: PriceInfo) => void;
  onError: (id: TokenId, message: string) => void;
  onAlert: (event: AlertEvent) => void;
}

/**
 * 每秒轮询 + 阈值告警引擎。
 * 命中规则：实时价与阈值都截断到小数点后 4 位，截断价 >= 阈值即触发。
 * 防抖：仅在「未命中 → 命中」的瞬间触发，且同一方向需间隔 cooldownMinutes。
 */
export class MonitorEngine {
  private config: AppConfig | null = null;
  private states: Record<TokenId, AlertState>;
  private timer: ReturnType<typeof setInterval> | null = null;
  private inFlight = false;
  private running = false;
  private callbacks: EngineCallbacks | null = null;

  constructor(states: Record<TokenId, AlertState>) {
    this.states = states;
  }

  get isRunning(): boolean {
    return this.running;
  }

  start(config: AppConfig, callbacks: EngineCallbacks): void {
    this.stop();
    this.running = true;
    this.config = config;
    this.callbacks = callbacks;
    void this.tick();
    this.armTimer();
  }

  stop(): void {
    this.running = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  updateConfig(config: AppConfig): void {
    this.config = config;
    if (this.running) this.armTimer();
  }

  updateStates(states: Record<TokenId, AlertState>): void {
    this.states = states;
  }

  async pollNow(): Promise<void> {
    if (this.inFlight) return;
    await this.tick();
  }

  private armTimer(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = setInterval(() => void this.tick(), POLL_INTERVAL_MS);
  }

  private async tick(): Promise<void> {
    if (!this.running || this.inFlight || !this.config || !this.callbacks) return;
    this.inFlight = true;
    const cfg = this.config;
    const cb = this.callbacks;
    try {
      await Promise.all(
        TOKEN_LIST.map(async (meta) => {
          if (!cfg.tokens[meta.id].enabled) return;
          try {
            const info = await fetchPrice(meta.pairAddress);
            cb.onPrice(meta.id, info);
            await this.evaluate(meta.id, info.price, cfg, cb);
          } catch (error) {
            cb.onError(meta.id, error instanceof Error ? error.message : '未知错误');
          }
        }),
      );
    } finally {
      this.inFlight = false;
    }
  }

  private async evaluate(
    id: TokenId,
    price: number,
    cfg: AppConfig,
    cb: EngineCallbacks,
  ): Promise<void> {
    const tokenCfg = cfg.tokens[id];
    const state = this.states[id];
    const now = Date.now();
    const cooldownMs = Math.max(0, cfg.cooldownMinutes) * 60_000;
    let dirty = false;

    dirty = (await this.checkSide(id, 'buy', price, tokenCfg, state, now, cooldownMs, cb)) || dirty;
    dirty = (await this.checkSide(id, 'sell', price, tokenCfg, state, now, cooldownMs, cb)) || dirty;

    if (dirty) await saveAlertStates(this.states);
  }

  private async checkSide(
    id: TokenId,
    type: AlertType,
    price: number,
    tokenCfg: TokenConfig,
    state: AlertState,
    now: number,
    cooldownMs: number,
    cb: EngineCallbacks,
  ): Promise<boolean> {
    const rule = type === 'buy' ? tokenCfg.buy : tokenCfg.sell;
    const stateKey = type === 'buy' ? 'lastInBuyRange' : 'lastInSellRange';
    const timeKey = type === 'buy' ? 'lastBuyAlertAt' : 'lastSellAlertAt';

    if (!rule.enabled) {
      state[stateKey] = false;
      return false;
    }

    const hit = hitThreshold(price, rule.threshold);
    const wasHit = state[stateKey] ?? false;
    const lastAt = state[timeKey] ?? 0;
    const cooled = now - lastAt >= cooldownMs;

    state[stateKey] = hit;
    if (!hit || wasHit || !cooled) return false;

    const event: AlertEvent = {
      id: `${id}-${type}-${now}`,
      token: id,
      type,
      price,
      at: now,
    };
    try {
      await sendAlertNotification(id, type, price);
    } catch {
      // 通知发送失败不影响告警记录与持久化
    }
    state[timeKey] = now;
    cb.onAlert(event);
    return true;
  }
}

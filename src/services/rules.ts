/** 价格采集固定为每秒一次（用户硬要求，不再提供间隔选项） */
export const POLL_INTERVAL_MS = 1000;

export const ALERT_VERB = { buy: '买进', sell: '卖出' } as const;

/** 取用户设置价的小数位数；无小数点返回 0 */
export function decimalPlaces(input: string): number {
  const value = input.trim();
  if (!/^\d+(?:\.\d+)?$/.test(value)) return 0;
  const dot = value.indexOf('.');
  return dot < 0 ? 0 : value.length - dot - 1;
}

/** 按指定小数位截断（直接舍弃，不四舍五入），带浮点误差容差 */
export function truncateTo(value: number, digits: number): number {
  if (!Number.isFinite(value)) return Number.NaN;
  if (digits <= 0) return Math.floor(value);
  const factor = 10 ** Math.min(12, digits);
  const scaled = value * factor;
  const epsilon = Math.max(1e-9, Math.abs(scaled) * 1e-9);
  return Math.floor(scaled + epsilon) / factor;
}

/**
 * 告警判定：
 * 买入 —— 实时价按「设置价的小数位数」截断后 <= 设置价（截断后）即触发。
 * 卖出 —— 实时价按同样位数截断后 >= 设置价（截断后）即触发。
 */
export function evaluateAlert(price: number, threshold: string, side: 'buy' | 'sell'): boolean {
  if (!threshold.trim()) return false;
  const target = Number(threshold);
  if (!Number.isFinite(target)) return false;
  const digits = decimalPlaces(threshold);
  const current = truncateTo(price, digits);
  const expected = truncateTo(target, digits);
  if (!Number.isFinite(current) || !Number.isFinite(expected)) return false;
  return side === 'buy' ? current <= expected : current >= expected;
}

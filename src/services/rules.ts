/** 价格采集固定为每秒一次（用户硬要求，不再提供间隔选项） */
export const POLL_INTERVAL_MS = 1000;

export const ALERT_VERB = { buy: '买进', sell: '卖出' } as const;

/**
 * 截断到小数点后 4 位（不是四舍五入）。
 * 加极小容差避免 IEEE754 把 0.0015 * 10000 算成 14.999999 导致误截为 0.0014。
 */
export function truncate4(value: number): number {
  if (!Number.isFinite(value)) return Number.NaN;
  return Math.floor(value * 10_000 + 1e-6) / 10_000;
}

/**
 * 统一命中规则：实时价与用户阈值都只比对小数点后前四位，
 * 截断后「实时价 >= 阈值」即命中。买入下限、卖出上限共用该规则。
 */
export function hitThreshold(price: number, threshold: string): boolean {
  if (!threshold.trim()) return false;
  const raw = Number(threshold);
  if (!Number.isFinite(raw)) return false;
  const p = truncate4(price);
  const t = truncate4(raw);
  if (!Number.isFinite(p) || !Number.isFinite(t)) return false;
  return p >= t;
}

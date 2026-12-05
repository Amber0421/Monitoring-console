import { formatPrice } from '../data/tokens';
import type { HourBucket, HourlyAnalysis, TokenId } from '../types';

const HOUR_MS = 3_600_000;
const BUCKET_COUNT = 10;

/** 取时间戳所在小时的起始时间 */
export function hourStartOf(timestamp: number): number {
  return Math.floor(timestamp / HOUR_MS) * HOUR_MS;
}

/**
 * 基于一小时内的全部采样价聚合出 OHLC、涨跌幅，
 * 再按价格分布桶划分支撑 / 压力区间，生成技术展示文本。
 */
export function analyzeHour(token: TokenId, bucket: HourBucket): HourlyAnalysis | null {
  const prices = bucket.prices.filter((value) => Number.isFinite(value) && value > 0);
  if (prices.length < 2) return null;

  const open = prices[0];
  const close = prices[prices.length - 1];
  let high = prices[0];
  let low = prices[0];
  for (const price of prices) {
    if (price > high) high = price;
    if (price < low) low = price;
  }
  const changeRatio = open > 0 ? ((close - open) / open) * 100 : 0;
  const span = high - low;

  const counts = new Array<number>(BUCKET_COUNT).fill(0);
  if (span > 0) {
    for (const price of prices) {
      const index = Math.min(BUCKET_COUNT - 1, Math.floor(((price - low) / span) * BUCKET_COUNT));
      counts[index] += 1;
    }
  } else {
    counts[Math.floor(BUCKET_COUNT / 2)] = prices.length;
  }

  const bucketRange = (index: number): [number, number] => {
    if (span <= 0) return [low, high];
    const step = span / BUCKET_COUNT;
    return [low + index * step, low + (index + 1) * step];
  };

  const busiestIn = (from: number, to: number): number => {
    let best = -1;
    let bestCount = 0;
    for (let index = Math.max(0, from); index <= Math.min(BUCKET_COUNT - 1, to); index += 1) {
      if (counts[index] > bestCount) {
        bestCount = counts[index];
        best = index;
      }
    }
    return best;
  };

  const closeIndex = span > 0 ? Math.floor(((close - low) / span) * BUCKET_COUNT) : Math.floor(BUCKET_COUNT / 2);
  const above = busiestIn(Math.min(BUCKET_COUNT - 1, closeIndex), BUCKET_COUNT - 1);
  const below = busiestIn(0, closeIndex - 1);
  const resistance: [number, number] = above >= 0 ? bucketRange(above) : [high - span * 0.1, high];
  const support: [number, number] = below >= 0 ? bucketRange(below) : [low, low + span * 0.1];

  const buyRange: [number, number] = support[1] > support[0] ? support : [low, close];
  const sellRange: [number, number] = resistance[1] > resistance[0] ? resistance : [close, high];
  const direction = changeRatio >= 0 ? '上涨' : '下跌';

  const advice =
    `本小时${direction} ${Math.abs(changeRatio).toFixed(2)}%，共采集 ${prices.length} 个价格点，` +
    `波动区间 $${formatPrice(low)} ~ $${formatPrice(high)}。` +
    `支撑参考 $${formatPrice(buyRange[0])} ~ $${formatPrice(buyRange[1])}，` +
    `压力参考 $${formatPrice(sellRange[0])} ~ $${formatPrice(sellRange[1])}；` +
    `技术上回踩支撑可关注买入机会，接近压力需注意卖出风险。` +
    `（非投资建议，仅技术展示）`;

  return {
    id: `${token}-${bucket.hourStart}`,
    token,
    hourStart: bucket.hourStart,
    open,
    close,
    high,
    low,
    changeRatio,
    resistance,
    support,
    buyRange,
    sellRange,
    advice,
    sampleCount: prices.length,
    createdAt: Date.now(),
  };
}

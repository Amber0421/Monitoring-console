import { PRICE_API } from '../data/tokens';
import type { PriceInfo } from '../types';

interface PoolInfoResponse {
  code: number;
  data?: {
    price?: number;
    changeRatio?: number;
    high_price_24h?: number;
    low_price_24h?: number;
    coinSymbol?: string;
  };
}

function withTimeout(ms: number): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, cleanup: () => clearTimeout(id) };
}

async function requestOnce(pairAddress: string, signal: AbortSignal): Promise<PriceInfo> {
  const url = `${PRICE_API}?pairAddress=${encodeURIComponent(pairAddress)}`;
  const res = await fetch(url, {
    signal,
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as PoolInfoResponse;
  const data = json.data;
  const price = data?.price;
  if (json.code !== 200 || !data || typeof price !== 'number') {
    throw new Error('接口返回格式异常');
  }
  return {
    price,
    changeRatio: Number(data.changeRatio ?? 0),
    high24h: Number(data.high_price_24h ?? 0),
    low24h: Number(data.low_price_24h ?? 0),
    symbol: data.coinSymbol ?? '',
    updatedAt: Date.now(),
  };
}

/** 拉取实时价格，失败时重试一次。 */
export async function fetchPrice(pairAddress: string): Promise<PriceInfo> {
  const first = withTimeout(12000);
  try {
    return await requestOnce(pairAddress, first.signal);
  } catch (error) {
    if (first.signal.aborted) throw error;
  } finally {
    first.cleanup();
  }

  const second = withTimeout(12000);
  try {
    return await requestOnce(pairAddress, second.signal);
  } finally {
    second.cleanup();
  }
}

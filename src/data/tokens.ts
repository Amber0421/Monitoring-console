import type { TokenId } from '../types';

export interface TokenMeta {
  id: TokenId;
  symbol: string;
  tokenAddress: string;
  pairAddress: string;
  sourceUrl: string;
}

export const PRICE_API = 'https://dex.devium.vip/dapp/blockchainSwapPool/info';

export const TOKEN_LIST: TokenMeta[] = [
  {
    id: 'Dev',
    symbol: 'DEV',
    tokenAddress: '0x46e9b20b73fae4d47c09b6eed99416bc438329f9',
    pairAddress: '0x0c258205fae0b064b7180b81cacc1ec4f31db0fe',
    sourceUrl:
      'https://dex.devium.vip/web/tokenDetails/?token=0x46e9b20b73fae4d47c09b6eed99416bc438329f9&pairAddress=0x0c258205fae0b064b7180b81cacc1ec4f31db0fe',
  },
  {
    id: 'TB',
    symbol: 'TB',
    tokenAddress: '0x90c49c3f143783fba788adc58921048c2bd9c5cd',
    pairAddress: '0x29fd4568fc61dcd9dda50c85df92a02c100c6bc3',
    sourceUrl:
      'https://dex.devium.vip/web/tokenDetails/?token=0x90c49c3f143783fba788adc58921048c2bd9c5cd&pairAddress=0x29fd4568fc61dcd9dda50c85df92a02c100c6bc3',
  },
  {
    id: 'WIUM',
    symbol: 'WIUM',
    tokenAddress: '0x2f03510013f8d32ee3c897ae62e6cffb959a9ce9',
    pairAddress: '0x34bd3e3a6e885014890930474f75df0270285799',
    sourceUrl:
      'https://dex.devium.vip/web/tokenDetails/?token=0x2f03510013f8d32ee3c897ae62e6cffb959a9ce9&pairAddress=0x34bd3e3a6e885014890930474f75df0270285799',
  },
];

export const TOKEN_MAP = Object.fromEntries(
  TOKEN_LIST.map((item) => [item.id, item]),
) as Record<TokenId, TokenMeta>;

export function formatPrice(value: number): string {
  if (!Number.isFinite(value)) return '--';
  if (value >= 1) return value.toFixed(4);
  return value.toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
}

import { TOKEN_LIST, formatPrice } from '../data/tokens';
import type { AppConfig, PriceInfo, TokenId, ViewId } from '../types';

interface OverviewProps {
  config: AppConfig;
  prices: Record<TokenId, PriceInfo | null>;
  running: boolean;
  lastTick: number | null;
  onNavigate: (view: ViewId) => void;
}

export function Overview({ config, prices, running, lastTick, onNavigate }: OverviewProps) {
  return (
    <div className="view-stack">
      <section className="hero-card">
        <div>
          <p className="eyebrow">DEVIUM · 三币种监控</p>
          <h2>价格落入区间，立刻提醒你</h2>
          <p className="hero-desc">
            Dev / TB / WIUM 全天轮询，买进卖出区间独立设置。配置自动保存在本机，重启不丢失。
          </p>
        </div>
        <div className="hero-state">
          <span className={`state-badge ${running ? 'is-on' : ''}`}>
            {running ? '24H 监控中' : '已暂停'}
          </span>
          <small>
            上次刷新 {lastTick ? new Date(lastTick).toLocaleTimeString('zh-CN', { hour12: false }) : '--:--:--'}
          </small>
        </div>
      </section>

      <div className="summary-grid">
        {TOKEN_LIST.map((meta) => {
          const info = prices[meta.id];
          const tokenConfig = config.tokens[meta.id];
          const change = info?.changeRatio ?? 0;
          return (
            <button
              key={meta.id}
              type="button"
              className="summary-card"
              onClick={() => onNavigate(meta.id)}
            >
              <div className="summary-top">
                <span className="summary-coin">{meta.id.charAt(0)}</span>
                <span className="summary-name">{meta.id}</span>
                <span className={`summary-dot ${tokenConfig.enabled ? 'is-on' : ''}`} />
              </div>
              <strong>{info ? `$${formatPrice(info.price)}` : '--'}</strong>
              <span className={change >= 0 ? 'delta-up' : 'delta-down'}>
                {info ? `${change >= 0 ? '+' : ''}${change.toFixed(2)}%` : '等待数据'}
              </span>
              <div className="summary-tags">
                <span className={tokenConfig.buy.enabled ? 'tag tag-buy' : 'tag'}>买</span>
                <span className={tokenConfig.sell.enabled ? 'tag tag-sell' : 'tag'}>卖</span>
                <span className="tag">每 {Math.round(config.pollIntervalMs / 1000)}s</span>
              </div>
              <span className="summary-cta">查看并编辑 →</span>
            </button>
          );
        })}
      </div>

      <section className="notice-card">
        <h4>后台轮询说明</h4>
        <p>
          应用在前台持续轮询；切到后台后，Android / iOS 的系统省电策略会限制定时器和网络请求。
          想要尽可能接近 24 小时不间断，请把本 App 加入系统的「后台运行 / 电池白名单」并允许后台通知。
        </p>
      </section>
    </div>
  );
}

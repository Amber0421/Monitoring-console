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
          <h2>每秒采集，命中阈值立刻提醒</h2>
          <p className="hero-desc">
            Dev / TB / WIUM 每秒拉取最新价，只比对小数点后前四位；买入下限、卖出上限独立设置，配置自动保存在本机。
          </p>
        </div>
        <div className="hero-state">
          <span className={`state-badge ${running ? 'is-on' : ''}`}>
            {running ? '每秒监控中' : '已暂停'}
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
                <span className="tag">每秒</span>
              </div>
              <span className="summary-cta">查看并编辑 →</span>
            </button>
          );
        })}
      </div>

      <section className="notice-card">
        <h4>采集与保活说明</h4>
        <p>
          每个币种每秒拉取一次最新价，拿到立即按小数点后前四位判断并推送，不延迟。
          Android 可在设置中开启前台服务，熄屏 / 锁屏由原生服务持续监控（状态栏常驻通知请勿划掉）；
          厂商省电策略仍可能回收服务，建议关闭电池优化并加入后台白名单。
          iOS 受系统限制，退到后台后无法保证高频轮询。
        </p>
      </section>
    </div>
  );
}

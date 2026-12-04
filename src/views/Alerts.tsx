import { formatPrice } from '../data/tokens';
import type { AlertEvent } from '../types';

interface AlertsProps {
  events: AlertEvent[];
  onClear: () => void;
}

export function Alerts({ events, onClear }: AlertsProps) {
  return (
    <div className="view-stack">
      <section className="section-head">
        <div>
          <h2>告警记录</h2>
          <p>仅本地保存最近 100 条，缓存价格历史不参与告警判断。</p>
        </div>
        {events.length > 0 && (
          <button type="button" className="ghost-btn" onClick={onClear}>
            清空记录
          </button>
        )}
      </section>

      {events.length === 0 ? (
        <div className="empty-card">
          <span className="empty-mark">✿</span>
          <h3>还没有触发过提醒</h3>
          <p>开启某个币种的买入或卖出区间后，价格落入区间就会记录在这里。</p>
        </div>
      ) : (
        <div className="alert-list">
          {events.map((event) => (
            <article key={event.id} className="alert-row">
              <span className={`alert-kind ${event.type}`}>
                {event.type === 'buy' ? '买进' : '卖出'}
              </span>
              <div className="alert-body">
                <strong>
                  {event.token} {event.type === 'buy' ? '买进' : '卖出'}！！！
                </strong>
                <span>{new Date(event.at).toLocaleString('zh-CN', { hour12: false })}</span>
              </div>
              <span className="alert-price">${formatPrice(event.price)}</span>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

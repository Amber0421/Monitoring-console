import { TOKEN_LIST } from '../data/tokens';
import type { PermissionValue } from '../services/notifications';
import type { AppConfig } from '../types';

interface SettingsProps {
  config: AppConfig;
  permission: PermissionValue;
  running: boolean;
  onPollInterval: (ms: number) => void;
  onCooldown: (minutes: number) => void;
  onRequestPermission: () => void;
  onToggleRunning: () => void;
  onPollNow: () => void;
  onReset: () => void;
}

const INTERVALS = [
  { label: '10 秒', value: 10_000 },
  { label: '30 秒', value: 30_000 },
  { label: '1 分钟', value: 60_000 },
  { label: '2 分钟', value: 120_000 },
  { label: '5 分钟', value: 300_000 },
];

const PERMISSION_TEXT: Record<PermissionValue, string> = {
  granted: '已授权',
  denied: '已拒绝（需在系统设置中开启）',
  prompt: '尚未申请',
};

export function Settings({
  config,
  permission,
  running,
  onPollInterval,
  onCooldown,
  onRequestPermission,
  onToggleRunning,
  onPollNow,
  onReset,
}: SettingsProps) {
  return (
    <div className="view-stack">
      <section className="section-head">
        <div>
          <h2>设置</h2>
          <p>所有改动都会立即保存到本机，重启 App 后保留。</p>
        </div>
      </section>

      <section className="settings-card">
        <h3>通知权限</h3>
        <p className="settings-note">
          告警文案为「XX 买进！！！」/「XX 卖出！！！」，使用手机系统本地通知。
        </p>
        <div className="settings-row">
          <span className={`permission-badge ${permission}`}>{PERMISSION_TEXT[permission]}</span>
          <button type="button" className="primary-btn" onClick={onRequestPermission}>
            申请通知权限
          </button>
        </div>
      </section>

      <section className="settings-card">
        <h3>轮询与防抖</h3>
        <div className="settings-row">
          <label htmlFor="poll-interval">轮询间隔</label>
          <select
            id="poll-interval"
            value={config.pollIntervalMs}
            onChange={(event) => onPollInterval(Number(event.target.value))}
          >
            {INTERVALS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="settings-row">
          <label htmlFor="cooldown">重复告警间隔（分钟）</label>
          <input
            id="cooldown"
            type="number"
            min={0}
            max={1440}
            step={1}
            value={config.cooldownMinutes}
            onChange={(event) => onCooldown(Number(event.target.value))}
          />
        </div>
        <p className="settings-note">
          同一币种、同一方向，只有价格「新进入」区间且距上次提醒超过该间隔才会再次推送，避免短时间疯狂弹窗。
        </p>
        <div className="settings-row">
          <button type="button" className="ghost-btn" onClick={onToggleRunning}>
            {running ? '暂停监控' : '继续监控'}
          </button>
          <button type="button" className="ghost-btn" onClick={onPollNow}>
            立即刷新一次
          </button>
        </div>
      </section>

      <section className="settings-card">
        <h3>数据源</h3>
        <ul className="source-list">
          {TOKEN_LIST.map((meta) => (
            <li key={meta.id}>
              <strong>{meta.id}</strong>
              <a href={meta.sourceUrl} target="_blank" rel="noreferrer">
                {meta.sourceUrl}
              </a>
            </li>
          ))}
        </ul>
        <p className="settings-note">
          价格取自 DEVIUM Dex 交易对接口，缓存价格历史仅用于走势展示，不参与告警判定。
        </p>
      </section>

      <section className="settings-card">
        <h3>存储与后台</h3>
        <p className="settings-note">
          币种开关、买卖区间、告警开关、轮询间隔均本地持久化；原生端优先使用安全存储。
          App 切到后台后受系统省电策略限制，建议加入后台运行白名单以保持 24 小时监控。
        </p>
        <button
          type="button"
          className="danger-btn"
          onClick={() => {
            if (window.confirm('确定恢复默认配置？所有币种区间与开关将被清空。')) onReset();
          }}
        >
          恢复默认配置
        </button>
      </section>
    </div>
  );
}

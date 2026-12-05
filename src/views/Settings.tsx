import { TOKEN_LIST } from '../data/tokens';
import type { PermissionValue } from '../services/notifications';
import type { AppConfig } from '../types';

interface SettingsProps {
  config: AppConfig;
  permission: PermissionValue;
  running: boolean;
  foregroundAvailable: boolean;
  onForegroundService: (enabled: boolean) => void;
  onCooldown: (minutes: number) => void;
  onCooldownToggle: (enabled: boolean) => void;
  onRequestPermission: () => void;
  onToggleRunning: () => void;
  onPollNow: () => void;
  onReset: () => void;
}

const PERMISSION_TEXT: Record<PermissionValue, string> = {
  granted: '已授权',
  denied: '已拒绝（需在系统设置中开启）',
  prompt: '尚未申请',
};

export function Settings({
  config,
  permission,
  running,
  foregroundAvailable,
  onForegroundService,
  onCooldown,
  onCooldownToggle,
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
        <h3>采集频率与防抖</h3>
        <div className="settings-row">
          <label>价格采集频率</label>
          <span className="permission-badge granted">每秒 1 次（固定）</span>
        </div>
        <div className="settings-row">
          <label htmlFor="cooldown-enabled">重复提醒冷却开关</label>
          <label className="switch">
            <input
              id="cooldown-enabled"
              type="checkbox"
              checked={config.cooldownEnabled}
              onChange={(event) => onCooldownToggle(event.target.checked)}
            />
            <span className="switch-track" />
          </label>
        </div>
        <div className="settings-row">
          <label htmlFor="cooldown">冷却间隔（分钟）</label>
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
          判定方式：按设置价的小数位数截取实时价（直接舍弃、不四舍五入），买入 ≤ 设置价、卖出 ≥ 设置价即推送。
          冷却开启时同一方向需满足间隔；关闭时只在条件从「未满足」变为「满足」的瞬间推送一次，避免一秒多条轰炸。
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
        <h3>后台保活</h3>
        {foregroundAvailable && (
          <div className="settings-row">
            <label htmlFor="foreground-service">Android 前台服务（熄屏持续监控）</label>
            <label className="switch">
              <input
                id="foreground-service"
                type="checkbox"
                checked={config.foregroundService}
                onChange={(event) => onForegroundService(event.target.checked)}
              />
              <span className="switch-track" />
            </label>
          </div>
        )}
        <p className="settings-note">
          <strong>Android：</strong>开启后状态栏会显示常驻通知，熄屏 / 锁屏时由原生服务每秒轮询并推送告警，请勿划掉该通知；
          仍建议关闭电池优化、允许自启动与后台运行。厂商省电策略可能回收服务，无法 100% 保证 24 小时不间断。
          <br />
          <strong>iOS：</strong>系统禁止无限高频后台轮询，退到后台后定时器会被冻结，无法保证 24 小时每秒采集；
          仅在前台及短暂后台时间内生效，这是 iOS 的系统边界。
        </p>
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
          价格取自 DEVIUM Dex 交易对接口。小时分析基于本机实际采集到的每秒价格聚合，
          缓存价格历史仅用于走势展示，不参与告警判定。
        </p>
      </section>

      <section className="settings-card">
        <h3>本地存储</h3>
        <p className="settings-note">
          币种开关、买入价、卖出价、告警开关、冷却设置、保活开关及每小时分析记录均本地持久化；原生端优先使用安全存储。
        </p>
        <button
          type="button"
          className="danger-btn"
          onClick={() => {
            if (window.confirm('确定恢复默认配置？所有币种阈值、开关与分析记录将被清空。')) onReset();
          }}
        >
          恢复默认配置
        </button>
      </section>
    </div>
  );
}

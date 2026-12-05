import { useState } from 'react';
import { TokenPanel } from './components/TokenPanel';
import { PauseIcon, PlayIcon, RefreshIcon } from './components/PixelIcons';
import { Sidebar } from './components/Sidebar';
import { TOKEN_LIST, TOKEN_MAP } from './data/tokens';
import { useMonitor } from './hooks/useMonitor';
import type { TokenId, ViewId } from './types';
import { Alerts } from './views/Alerts';
import { Overview } from './views/Overview';
import { Settings } from './views/Settings';

const VIEW_TITLE: Record<ViewId, string> = {
  overview: '总览',
  Dev: 'Dev 监控',
  TB: 'TB 监控',
  WIUM: 'WIUM 监控',
  history: '告警记录',
  settings: '设置',
};

export default function App() {
  const monitor = useMonitor();
  const [view, setView] = useState<ViewId>('overview');

  const navigate = (next: ViewId) => {
    setView(next);
    if (typeof window !== 'undefined' && window.innerWidth <= 700) {
      monitor.setSidebarCollapsed(true);
    }
  };

  const tokenViews: TokenId[] = ['Dev', 'TB', 'WIUM'];
  const isTokenView = tokenViews.includes(view as TokenId);

  return (
    <div className={`app-shell ${monitor.config.sidebarCollapsed ? 'nav-collapsed' : 'nav-expanded'}`}>
      <Sidebar
        collapsed={monitor.config.sidebarCollapsed}
        active={view}
        running={monitor.running}
        onNavigate={navigate}
        onToggle={() => monitor.setSidebarCollapsed(!monitor.config.sidebarCollapsed)}
      />
      {!monitor.config.sidebarCollapsed && (
        <div className="scrim" onClick={() => monitor.setSidebarCollapsed(true)} aria-hidden="true" />
      )}

      <div className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>森系监控</span>
            <span className="crumb-sep">/</span>
            <strong>{VIEW_TITLE[view]}</strong>
          </div>
          <div className="top-actions">
            <button
              type="button"
              className="tool-btn"
              onClick={monitor.toggleRunning}
              title={monitor.running ? '暂停监控' : '继续监控'}
            >
              {monitor.running ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
              <span>{monitor.running ? '暂停' : '继续'}</span>
            </button>
            <button type="button" className="tool-btn" onClick={monitor.pollNow} title="立即刷新">
              <RefreshIcon size={14} />
              <span>刷新</span>
            </button>
          </div>
        </header>

        <main className="content">
          {view === 'overview' && (
            <Overview
              config={monitor.config}
              prices={monitor.prices}
              running={monitor.running}
              lastTick={monitor.lastTick}
              onNavigate={navigate}
            />
          )}

          {isTokenView && (
            <div className="view-stack">
              <section className="section-head">
                <div>
                  <h2>{TOKEN_MAP[view as TokenId].id} 监控</h2>
                  <p>设置买入价与卖出价，按输入小数位截取实时价判断；详情页可查看小时分析报告。</p>
                </div>
              </section>
              {TOKEN_LIST.filter((meta) => meta.id === (view as TokenId)).map((meta) => (
                <TokenPanel
                  key={meta.id}
                  meta={meta}
                  info={monitor.prices[meta.id]}
                  config={monitor.config.tokens[meta.id]}
                  points={monitor.history[meta.id]}
                  analyses={monitor.analyses.filter((item) => item.token === meta.id)}
                  bucket={monitor.hourBuckets[meta.id]}
                  error={monitor.errors[meta.id]}
                  lastAlert={monitor.events.find((event) => event.token === meta.id)}
                  onToggleMonitor={(enabled) => monitor.updateToken(meta.id, { enabled })}
                  onToggleRange={(side, enabled) => monitor.updateRange(meta.id, side, { enabled })}
                  onRangeValue={(side, value) =>
                    monitor.updateRange(meta.id, side, { threshold: value })
                  }
                />
              ))}
            </div>
          )}

          {view === 'history' && <Alerts events={monitor.events} onClear={monitor.clearEvents} />}

          {view === 'settings' && (
            <Settings
              config={monitor.config}
              permission={monitor.permission}
              running={monitor.running}
              foregroundAvailable={monitor.foregroundAvailable}
              onForegroundService={monitor.setForegroundService}
              onCooldown={monitor.setCooldown}
              onCooldownToggle={monitor.setCooldownEnabled}
              onRequestPermission={() => void monitor.requestPermission()}
              onToggleRunning={monitor.toggleRunning}
              onPollNow={monitor.pollNow}
              onReset={monitor.resetConfig}
            />
          )}
        </main>
      </div>
    </div>
  );
}

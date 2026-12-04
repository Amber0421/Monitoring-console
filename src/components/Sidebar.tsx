import type { ReactNode } from 'react';
import type { ViewId } from '../types';
import {
  AppMark,
  BellIcon,
  ChevronIcon,
  CoinIcon,
  GearIcon,
  HomeIcon,
  LeafIcon,
  LineDog,
} from './PixelIcons';

interface SidebarProps {
  collapsed: boolean;
  active: ViewId;
  running: boolean;
  onNavigate: (view: ViewId) => void;
  onToggle: () => void;
}

const NAV_ITEMS: { id: ViewId; label: string; icon: ReactNode }[] = [
  { id: 'overview', label: '总览', icon: <HomeIcon size={20} /> },
  { id: 'Dev', label: 'Dev', icon: <CoinIcon letter="D" size={20} /> },
  { id: 'TB', label: 'TB', icon: <CoinIcon letter="T" size={20} /> },
  { id: 'WIUM', label: 'WIUM', icon: <CoinIcon letter="W" size={20} /> },
  { id: 'history', label: '告警记录', icon: <BellIcon size={20} /> },
  { id: 'settings', label: '设置', icon: <GearIcon size={20} /> },
];

export function Sidebar({ collapsed, active, running, onNavigate, onToggle }: SidebarProps) {
  return (
    <aside className={`sidebar ${collapsed ? 'is-collapsed' : 'is-expanded'}`}>
      <div className="side-leaves" aria-hidden="true">
        <LeafIcon size={52} className="leaf leaf-1" />
        <LeafIcon size={34} className="leaf leaf-2" />
        <LeafIcon size={24} className="leaf leaf-3" />
      </div>

      <div className="side-brand">
        <span className="brand-mark">
          <AppMark size={collapsed ? 34 : 40} />
        </span>
        {!collapsed && (
          <span className="brand-text">
            森系监控
            <small>DEVIUM · 24H</small>
          </span>
        )}
      </div>

      <nav className="side-nav" aria-label="主导航">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${active === item.id ? 'is-active' : ''}`}
            onClick={() => onNavigate(item.id)}
            title={collapsed ? item.label : undefined}
          >
            <span className="nav-icon">{item.icon}</span>
            {!collapsed && <span className="nav-label">{item.label}</span>}
            {active === item.id && <span className="nav-tick" aria-hidden="true" />}
          </button>
        ))}
      </nav>

      <div className="side-bottom">
        <div className="side-status">
          <span className={`status-dot ${running ? 'is-on' : ''}`} />
          {!collapsed && <span>{running ? '监控运行中' : '监控已暂停'}</span>}
        </div>
        <LineDog size={collapsed ? 48 : 76} className="side-dog" />
        <button
          type="button"
          className="collapse-btn"
          onClick={onToggle}
          aria-label={collapsed ? '展开导航' : '收起导航'}
        >
          <ChevronIcon direction={collapsed ? 'right' : 'left'} size={16} />
          {!collapsed && <span>收起导航</span>}
        </button>
      </div>
    </aside>
  );
}

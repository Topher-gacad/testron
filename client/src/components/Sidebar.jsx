/**
 * Main sidebar navigation component.
 * Displays nav links, connection status, and AI provider indicator.
 */

import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Play,
  FlaskConical,
  FolderOpen,
  History,
  Settings,
  Zap,
  Wifi,
  WifiOff,
  LogOut,
  User,
} from 'lucide-react';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/runner', icon: Play, label: 'Test Runner' },
  { to: '/tests', icon: FlaskConical, label: 'Test Cases' },
  { to: '/suites', icon: FolderOpen, label: 'Test Suites' },
  { to: '/history', icon: History, label: 'Run History' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export default function Sidebar({ wsConnected, username, onLogout }) {
  return (
    <aside className="w-64 bg-surface-1 border-r border-zinc-800 flex flex-col h-screen sticky top-0">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-brand-600 rounded-lg flex items-center justify-center">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight">Testron</h1>
            <p className="text-[11px] text-zinc-500 -mt-0.5">AI-Powered QA Testing</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-brand-600/15 text-brand-400'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
              }`
            }
          >
            <Icon className="w-[18px] h-[18px]" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* User + Status bar */}
      <div className="border-t border-zinc-800">
        {/* User info */}
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-brand-600/20 flex items-center justify-center">
              <User className="w-3.5 h-3.5 text-brand-400" />
            </div>
            <span className="text-xs text-zinc-300 font-medium">{username || 'User'}</span>
          </div>
          <button
            onClick={onLogout}
            title="Sign out"
            className="p-1.5 text-zinc-600 hover:text-red-400 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Connection status */}
        <div className="px-4 py-2 border-t border-zinc-800/50 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs">
            {wsConnected ? (
              <>
                <Wifi className="w-3 h-3 text-success" />
                <span className="text-success">Connected</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3 h-3 text-danger" />
                <span className="text-danger">Disconnected</span>
              </>
            )}
          </div>
          <p className="text-[10px] text-zinc-600">v1.0.0</p>
        </div>
      </div>
    </aside>
  );
}

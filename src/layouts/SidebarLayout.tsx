import { useState, type ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  Cpu,
  CreditCard,
  Droplets,
  FileBarChart2,
  FileText,
  FlaskConical,
  Globe,
  History,
  LayoutDashboard,
  MapPin,
  Menu,
  Moon,
  PlayCircle,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { AlertRecord, AppPageId, DeviceHardwareStatus, Station, UserRole } from '../types/sws';

interface NavGroup {
  label: string;
  items: { id: AppPageId; label: string; Icon: typeof LayoutDashboard; adminOnly?: boolean }[];
}

export const APP_NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { id: 'dashboard', label: 'Overview Dashboard', Icon: LayoutDashboard },
      { id: 'get-water', label: 'Get Water', Icon: Droplets },
      { id: 'smart-dispensing', label: 'Smart Dispensing', Icon: Activity },
      { id: 'dispense-assurance', label: 'Dispense Assurance', Icon: ShieldCheck },
    ],
  },
  {
    label: 'Monitoring & Data',
    items: [
      { id: 'live-monitoring', label: 'Live Device Monitoring', Icon: Cpu },
      { id: 'analytics', label: 'Water Analytics', Icon: BarChart3 },
      { id: 'payments', label: 'Payment Management', Icon: CreditCard },
      { id: 'transactions', label: 'Transaction History', Icon: History },
    ],
  },
  {
    label: 'Administration',
    items: [
      { id: 'stations', label: 'Station Management', Icon: MapPin },
      { id: 'device-config', label: 'Device Configuration', Icon: Sliders },
      { id: 'fault-centre', label: 'Fault & Alert Centre', Icon: AlertTriangle },
      { id: 'ai-advisor', label: 'AI Water Advisor', Icon: Sparkles },
      { id: 'reports', label: 'Reports', Icon: FileBarChart2 },
      { id: 'google-docs', label: 'Google Docs', Icon: FileText },
    ],
  },
  {
    label: 'Evaluation & System',
    items: [
      { id: 'visual-tour', label: 'Visual Tour', Icon: PlayCircle },
      { id: 'test-suite', label: 'Evaluator Test Suite', Icon: FlaskConical },
      { id: 'documentation', label: 'Documentation', Icon: Globe },
      { id: 'settings', label: 'Settings', Icon: Settings },
    ],
  },
];

const PAGE_TITLES: Record<AppPageId, string> = {
  home: 'Home',
  about: 'About the Project',
  'how-it-works': 'How It Works',
  features: 'Features',
  technology: 'Technology Stack',
  architecture: 'System Architecture',
  impact: 'Project Impact',
  documentation: 'Documentation',
  dashboard: 'Overview Dashboard',
  'get-water': 'Get Water',
  'smart-dispensing': 'Smart Dispensing',
  'live-monitoring': 'Live Device Monitoring',
  'dispense-assurance': 'Dispense Assurance',
  analytics: 'Water Consumption Analytics',
  payments: 'Payment Management',
  transactions: 'Transaction History',
  stations: 'Station Management',
  'device-config': 'Device Configuration',
  'fault-centre': 'Fault & Alert Centre',
  'ai-advisor': 'AI Water Management Advisor',
  reports: 'Reports',
  'google-docs': 'Google Docs',
  'visual-tour': 'Visual Tour',
  'test-suite': 'Evaluator Test Suite',
  settings: 'Settings',
};

interface SidebarLayoutProps {
  currentPage: AppPageId;
  onNavigate: (page: AppPageId) => void;
  stations: Station[];
  selectedStationId: string;
  onSelectStation: (stationId: string) => void;
  device?: DeviceHardwareStatus;
  alerts: AlertRecord[];
  darkMode: boolean;
  onToggleDarkMode: () => void;
  role: UserRole;
  onToggleRole: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  children: ReactNode;
}

export function SidebarLayout({
  currentPage,
  onNavigate,
  stations,
  selectedStationId,
  onSelectStation,
  device,
  alerts,
  darkMode,
  onToggleDarkMode,
  role,
  onToggleRole,
  searchQuery,
  onSearchChange,
  children,
}: SidebarLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const activeAlerts = alerts.filter((a) => a.status !== 'resolved');
  const criticalCount = activeAlerts.filter((a) => a.severity === 'critical').length;
  const deviceOnline = device ? device.esp32.connected && device.network.online : false;

  const renderNavContent = (onItemClick?: () => void) => (
    <div className="flex flex-col h-full">
      {/* Brand header */}
      <div className="h-14 px-3.5 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNavigate('home');
            onItemClick?.();
          }}
          className="flex items-center gap-2 min-w-0 cursor-pointer text-left"
        >
          <div className="w-7 h-7 rounded-lg bg-[#0a1f3c] dark:bg-sky-500 flex items-center justify-center shrink-0">
            <Droplets className="w-4 h-4 text-cyan-300 dark:text-slate-950" />
          </div>
          {!collapsed && (
            <span className="font-bold text-[13px] tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              SMART WATER STATION
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto py-2.5 px-2.5 space-y-3" aria-label="Application navigation">
        {APP_NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="px-2.5 mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {group.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = currentPage === item.id;
                const Icon = item.Icon;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(item.id);
                        onItemClick?.();
                      }}
                      title={collapsed ? item.label : undefined}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0a1f3c] text-white dark:bg-sky-500 dark:text-slate-950'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {!collapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
                      {!collapsed && item.id === 'fault-centre' && activeAlerts.length > 0 && (
                        <span
                          className={`ml-auto text-[11px] font-mono tabular-nums font-semibold ${
                            isActive
                              ? 'text-white/90 dark:text-slate-950'
                              : criticalCount > 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {activeAlerts.length}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom quick back to website */}
      <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNavigate('home');
            onItemClick?.();
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Globe className="w-3.5 h-3.5 shrink-0" />
          {!collapsed && <span>Public Website</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f8fb] dark:bg-[#07111f] text-slate-900 dark:text-slate-100">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-white dark:bg-[#0a1628] border-r border-slate-200 dark:border-slate-800 sticky top-0 h-screen transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[272px]'
        }`}
      >
        {renderNavContent()}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0a1628] h-full shadow-2xl z-10 flex flex-col">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-3.5 right-3 p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            {renderNavContent(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top app bar */}
        <header className="h-16 sticky top-0 z-30 bg-white/95 dark:bg-[#0a1628]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
              {PAGE_TITLES[currentPage]}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Search input */}
            <div className="hidden md:flex items-center relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    onNavigate('transactions');
                  }
                }}
                placeholder="Search orders, alerts..."
                aria-label="Search transactions or alerts"
                className="w-44 xl:w-56 pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            {/* Station selector */}
            <select
              value={selectedStationId}
              onChange={(e) => onSelectStation(e.target.value)}
              aria-label="Select station"
              className="hidden sm:block py-1.5 px-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {stations.map((st) => (
                <option key={st.stationId} value={st.stationId}>
                  {st.stationId}
                </option>
              ))}
            </select>

            {/* Real simulated device link indicator */}
            <button
              type="button"
              onClick={() => onNavigate('live-monitoring')}
              title="Open Live Device Monitoring"
              className="hidden xl:inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span
                className={`w-2 h-2 rounded-full ${deviceOnline ? 'bg-emerald-500' : 'bg-red-500'}`}
                aria-hidden="true"
              />
              {deviceOnline ? 'ESP32 Sim Online' : 'ESP32 Sim Offline'}
            </button>

            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={`Notifications (${activeAlerts.length} active)`}
                className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {activeAlerts.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" aria-hidden="true" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl bg-white dark:bg-[#0d1a2d] border border-slate-200 dark:border-slate-800 shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Active Alerts ({activeAlerts.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onNavigate('fault-centre');
                      }}
                      className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {activeAlerts.length === 0 ? (
                      <p className="px-4 py-6 text-xs text-slate-500 dark:text-slate-400 text-center">
                        No active alerts or faults.
                      </p>
                    ) : (
                      activeAlerts.slice(0, 6).map((a) => (
                        <button
                          key={a.alertId}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            onNavigate('fault-centre');
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                        >
                          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{a.title}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {a.stationId} · {a.severity} · {a.component}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Demo role toggle & avatar */}
            <button
              type="button"
              onClick={onToggleRole}
              title="Toggle demo role (not secure authentication)"
              className="inline-flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <img
                src="/src/assets/images/avatar_admin_profile_1798071536821.jpg"
                alt="Demo profile avatar"
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-md object-cover shrink-0"
              />
              <span className="hidden sm:inline text-xs font-medium text-slate-800 dark:text-slate-200">
                {role === 'admin' ? 'Admin (Demo)' : 'User (Demo)'}
              </span>
            </button>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import {
  LayoutDashboard,
  FileSpreadsheet,
  Fuel,
  Wrench,
  Database,
  Printer,
  ShieldCheck,
  Users,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Truck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NavPage, Permission, ROLE_LABELS } from '../../types';
import { Badge } from '../ui/Badge';

interface NavItem {
  id: NavPage;
  label: string;
  group: 'Operasional' | 'Administrasi';
  icon: React.FC<{ className?: string }>;
  perm: Permission;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', group: 'Operasional', icon: LayoutDashboard, perm: 'view_dashboard' },
  { id: 'slip', label: 'Pencairan Slip', group: 'Operasional', icon: FileSpreadsheet, perm: 'view_slip' },
  { id: 'bbm', label: 'Sistem Minyak / BBM', group: 'Operasional', icon: Fuel, perm: 'view_bbm' },
  { id: 'workshop', label: 'Perbengkelan', group: 'Operasional', icon: Wrench, perm: 'view_workshop' },
  { id: 'master', label: 'Master Data', group: 'Administrasi', icon: Database, perm: 'view_master' },
  { id: 'reports', label: 'Laporan & Cetak', group: 'Administrasi', icon: Printer, perm: 'view_reports' },
  { id: 'users', label: 'Manajemen Akun', group: 'Administrasi', icon: Users, perm: 'manage_users' },
  { id: 'audit', label: 'Audit & Backup', group: 'Administrasi', icon: ShieldCheck, perm: 'view_audit' },
];

interface AppShellProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activePage,
  onNavigate,
  children,
}) => {
  const { currentUser, theme, toggleTheme, logout, can, data } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => can(item.perm));
  const opsNav = visibleNav.filter((n) => n.group === 'Operasional');
  const adminNav = visibleNav.filter((n) => n.group === 'Administrasi');

  const currentTitle =
    visibleNav.find((n) => n.id === activePage)?.label || 'Operasional CPO';

  const pendingApprovals = data.slips.filter(
    (s) => s.statusApproval === 'Menunggu'
  ).length;
  const activeWorkshop = data.workshopLogs.filter(
    (w) => w.status !== 'Selesai'
  ).length;

  const roleBadgeTone =
    currentUser?.role === 'master_admin'
      ? 'accent'
      : currentUser?.role === 'admin'
        ? 'success'
        : 'warning';

  const renderNavGroup = (title: string, items: NavItem[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        <div className="px-3 mb-1.5 text-[11px] font-medium text-[var(--text-muted)]">
          {title}
        </div>
        <ul className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    setMobileOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 text-sm transition-colors flat-focus ${
                    isActive
                      ? 'bg-[var(--accent)] text-white font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] font-normal'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'slip' && pendingApprovals > 0 && (
                    <span
                      className={`font-mono-num text-[11px] font-semibold px-1.5 py-0.5 rounded-[2px] ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--warning-soft)] text-[var(--warning)]'
                      }`}
                    >
                      {pendingApprovals}
                    </span>
                  )}
                  {item.id === 'workshop' && activeWorkshop > 0 && (
                    <span
                      className={`font-mono-num text-[11px] font-semibold px-1.5 py-0.5 rounded-[2px] ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      }`}
                    >
                      {activeWorkshop}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[var(--bg-surface)]">
      <div className="h-16 px-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-[var(--accent)] text-white flex items-center justify-center">
            <Truck className="w-4 h-4" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
              DATA CPO
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Armada & Logistik
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="md:hidden p-2 bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-6 overflow-y-auto">
        {renderNavGroup('Operasional', opsNav)}
        {renderNavGroup('Administrasi', adminNav)}
      </nav>

      <div className="p-4 m-3 bg-[var(--bg-canvas)] space-y-3">
        <div>
          <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
            {currentUser?.name}
          </div>
          <div className="mt-1">
            {currentUser && (
              <Badge tone={roleBadgeTone}>{ROLE_LABELS[currentUser.role]}</Badge>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] transition-colors flat-focus"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar Akun
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <aside className="hidden md:block w-60 shrink-0 sticky top-0 h-[100dvh] z-[100] no-print">
        {renderSidebarContent()}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-[200] bg-black/50 md:hidden no-print"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="w-64 h-full max-w-[80vw]"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent()}
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-[100] h-16 bg-[var(--bg-canvas)] px-4 md:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-lg font-bold tracking-tight text-[var(--text-primary)] truncate">
              {currentTitle}
            </h1>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors flat-focus"
            title={theme === 'light' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Terang'}
          >
            {theme === 'light' ? (
              <>
                <Moon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Mode Gelap</span>
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Mode Terang</span>
              </>
            )}
          </button>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-8 pb-10 pt-2 print-container">
          {children}
        </main>
      </div>
    </div>
  );
};

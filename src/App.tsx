import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { NavPage } from './types';
import { AppShell } from './components/layout/AppShell';
import { ToastContainer } from './components/ui/ToastContainer';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { SlipPage } from './pages/SlipPage';
import { BbmPage } from './pages/BbmPage';
import { WorkshopPage } from './pages/WorkshopPage';
import { MasterDataPage } from './pages/MasterDataPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';
import { AuditLogPage } from './pages/AuditLogPage';

const MainApp: React.FC = () => {
  const { currentUser, loading, can } = useApp();
  const [activePage, setActivePage] = useState<NavPage>('dashboard');

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-muted)]">
        Memuat data sistem...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginPage />
        <ToastContainer />
      </>
    );
  }

  return (
    <>
      <AppShell activePage={activePage} onNavigate={setActivePage}>
        {activePage === 'dashboard' && can('view_dashboard') && (
          <DashboardPage onNavigate={setActivePage} />
        )}
        {activePage === 'slip' && can('view_slip') && <SlipPage />}
        {activePage === 'bbm' && can('view_bbm') && <BbmPage />}
        {activePage === 'workshop' && can('view_workshop') && <WorkshopPage />}
        {activePage === 'master' && can('view_master') && <MasterDataPage />}
        {activePage === 'reports' && can('view_reports') && <ReportsPage />}
        {activePage === 'users' && can('manage_users') && <UsersPage />}
        {activePage === 'audit' && can('view_audit') && <AuditLogPage />}
      </AppShell>
      <ToastContainer />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <MainApp />
    </AppProvider>
  );
};

export default App;

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { SidebarLayout } from './layouts/SidebarLayout';
import { TransactionDetailModal } from './components/TransactionDetailModal';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { GetWaterPage } from './pages/GetWaterPage';
import { SmartDispensingPage } from './pages/SmartDispensingPage';
import { DispenseAssurancePage } from './pages/DispenseAssurancePage';
import { LiveMonitoringPage } from './pages/LiveMonitoringPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { StationsPage } from './pages/StationsPage';
import { DeviceConfigPage } from './pages/DeviceConfigPage';
import { FaultCentrePage } from './pages/FaultCentrePage';
import { AiAdvisorPage } from './pages/AiAdvisorPage';
import { ReportsPage } from './pages/ReportsPage';
import { GoogleDocsPage } from './pages/GoogleDocsPage';
import { VisualTourPage } from './pages/VisualTourPage';
import { TestSuitePage } from './pages/TestSuitePage';
import { DocumentationPage } from './pages/DocumentationPage';
import { SettingsPage } from './pages/SettingsPage';
import { api, type BootstrapResponse } from './services/api';
import type { AppPageId, TransactionRecord, UserRole } from './types/sws';

function getInitialPage(): AppPageId {
  if (typeof window === 'undefined') return 'home';
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') return 'dashboard';
  const page = params.get('page') as AppPageId | null;
  if (page) return page;
  return 'home';
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<AppPageId>(getInitialPage);
  const [data, setData] = useState<BootstrapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStationId, setSelectedStationId] = useState('SWS-001');
  const [selectedReceipt, setSelectedReceipt] = useState<TransactionRecord | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [role, setRole] = useState<UserRole>('admin');

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('sws-theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem('sws-theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('sws-theme', 'light');
    }
  }, [darkMode]);

  const refresh = useCallback(async () => {
    try {
      const payload = await api.bootstrap();
      setData(payload);
      setError(null);
      if (
        payload.stations.length > 0 &&
        !payload.stations.some((s) => s.stationId === selectedStationId)
      ) {
        setSelectedStationId(payload.stations[0].stationId);
      }
    } catch (err) {
      setError((err as Error).message || 'Unable to connect to Smart Water Station backend.');
    } finally {
      setLoading(false);
    }
  }, [selectedStationId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Keep monitoring/dashboard synchronized cleanly
  useEffect(() => {
    const shouldPoll =
      currentPage === 'dashboard' ||
      currentPage === 'live-monitoring' ||
      currentPage === 'smart-dispensing';
    if (!shouldPoll) return;
    const t = setInterval(() => {
      void refresh();
    }, 5000);
    return () => clearInterval(t);
  }, [currentPage, refresh]);

  const handleNavigate = (page: AppPageId) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f6f8fb] dark:bg-[#07111f] text-slate-700 dark:text-slate-300 gap-3 p-6">
        <div className="w-8 h-8 border-2 border-[#1d4ed8] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium">Loading SMART WATER STATION...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f6f8fb] dark:bg-[#07111f] p-6 text-center gap-4">
        <h1 className="text-xl font-bold text-[#0a1f3c] dark:text-white">Connection Error</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md">{error}</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void refresh();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-[#1d4ed8] text-white cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Retry Connection
        </button>
      </div>
    );
  }

  if (!data) return null;

  const selectedStation = data.stations.find((s) => s.stationId === selectedStationId) ?? data.stations[0];
  const selectedDevice = selectedStation ? data.devices[selectedStation.stationId] : undefined;
  const activeSession = selectedStation ? data.activeSessions[selectedStation.stationId] : null;

  // Full-bleed public landing page
  if (
    currentPage === 'home' ||
    currentPage === 'about' ||
    currentPage === 'how-it-works' ||
    currentPage === 'features' ||
    currentPage === 'technology' ||
    currentPage === 'architecture' ||
    currentPage === 'impact'
  ) {
    return (
      <LandingPage
        onNavigate={handleNavigate}
        kpis={data.kpis}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />
    );
  }

  return (
    <>
      <SidebarLayout
        currentPage={currentPage}
        onNavigate={handleNavigate}
        stations={data.stations}
        selectedStationId={selectedStationId}
        onSelectStation={setSelectedStationId}
        device={selectedDevice}
        alerts={data.alerts}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        role={role}
        onToggleRole={() => setRole((r) => (r === 'admin' ? 'user' : 'admin'))}
        searchQuery={globalSearch}
        onSearchChange={setGlobalSearch}
      >
        {currentPage === 'dashboard' && (
          <DashboardPage
            kpis={data.kpis}
            stations={data.stations}
            selectedStation={selectedStation}
            device={selectedDevice}
            transactions={data.transactions}
            alerts={data.alerts}
            onNavigate={handleNavigate}
            onOpenReceipt={setSelectedReceipt}
            darkMode={darkMode}
          />
        )}

        {currentPage === 'get-water' && (
          <GetWaterPage
            stations={data.stations}
            selectedStationId={selectedStationId}
            onSelectStation={setSelectedStationId}
            device={selectedDevice}
            settings={data.settings}
            activeSession={activeSession}
            onRefresh={refresh}
            onOpenReceipt={setSelectedReceipt}
            transactions={data.transactions}
          />
        )}

        {currentPage === 'smart-dispensing' && (
          <SmartDispensingPage
            station={selectedStation}
            device={selectedDevice}
            activeSession={activeSession}
            onRefresh={refresh}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'dispense-assurance' && (
          <DispenseAssurancePage
            transactions={data.transactions}
            settings={data.settings}
            onOpenReceipt={setSelectedReceipt}
            darkMode={darkMode}
          />
        )}

        {currentPage === 'live-monitoring' && (
          <LiveMonitoringPage
            station={selectedStation}
            device={selectedDevice}
            sensorReadings={data.sensorReadings}
            onRefresh={refresh}
            darkMode={darkMode}
          />
        )}

        {currentPage === 'analytics' && (
          <AnalyticsPage
            transactions={data.transactions}
            stations={data.stations}
            darkMode={darkMode}
          />
        )}

        {currentPage === 'payments' && <PaymentsPage payments={data.payments} />}

        {currentPage === 'transactions' && (
          <TransactionsPage
            transactions={data.transactions}
            globalSearch={globalSearch}
            onOpenReceipt={setSelectedReceipt}
          />
        )}

        {currentPage === 'stations' && (
          <StationsPage
            stations={data.stations}
            onRefresh={refresh}
            onSelectStation={(id) => {
              setSelectedStationId(id);
              handleNavigate('live-monitoring');
            }}
          />
        )}

        {currentPage === 'device-config' && (
          <DeviceConfigPage
            settings={data.settings}
            stationId={selectedStationId}
            onRefresh={refresh}
          />
        )}

        {currentPage === 'fault-centre' && (
          <FaultCentrePage
            stationId={selectedStationId}
            alerts={data.alerts}
            faultCatalog={data.faultCatalog}
            onRefresh={refresh}
          />
        )}

        {currentPage === 'ai-advisor' && (
          <AiAdvisorPage
            kpis={data.kpis}
            transactions={data.transactions}
            alerts={data.alerts}
          />
        )}

        {currentPage === 'reports' && (
          <ReportsPage
            transactions={data.transactions}
            stations={data.stations}
            alerts={data.alerts}
            onOpenGoogleDocs={() => handleNavigate('google-docs')}
          />
        )}

        {currentPage === 'google-docs' && (
          <GoogleDocsPage
            kpis={data.kpis}
            stations={data.stations}
            transactions={data.transactions}
            alerts={data.alerts}
          />
        )}

        {currentPage === 'visual-tour' && <VisualTourPage onNavigate={handleNavigate} />}

        {currentPage === 'test-suite' && (
          <TestSuitePage stationId={selectedStationId} onRefresh={refresh} />
        )}

        {currentPage === 'documentation' && (
          <DocumentationPage
            kpis={data.kpis}
            settings={data.settings}
            transactions={data.transactions}
          />
        )}

        {currentPage === 'settings' && (
          <SettingsPage
            settings={data.settings}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            role={role}
            onSetRole={setRole}
            onRefresh={refresh}
          />
        )}
      </SidebarLayout>

      <TransactionDetailModal
        transaction={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />
    </>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { api } from './api/client.js';
import { Footer, Navbar } from './components/Navbar.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { WorkspacePage } from './pages/WorkspacePage.jsx';
import { ReportPage } from './pages/ReportPage.jsx';
import { ReportDetailPage } from './pages/ReportDetailPage.jsx';
import { BrowsePage } from './pages/BrowsePage.jsx';
import { MatchesPage } from './pages/MatchesPage.jsx';
import { InvestigationDetailPage } from './pages/InvestigationDetailPage.jsx';
import { VerificationPage } from './pages/VerificationPage.jsx';
import { NotificationsPage } from './pages/NotificationsPage.jsx';
import { RecoveryPage } from './pages/RecoveryPage.jsx';

export default function App() {
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshNotifications = useCallback(() => {
    api
      .getNotifications()
      .then((res) => setUnreadCount(res.unreadCount || 0))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#151514]">
        <Navbar unreadCount={unreadCount} />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route
              path="/workspace"
              element={<WorkspacePage onRefreshNotifications={refreshNotifications} />}
            />
            <Route
              path="/report/lost"
              element={<ReportPage mode="lost" onCreated={refreshNotifications} />}
            />
            <Route
              path="/report/found"
              element={<ReportPage mode="found" onCreated={refreshNotifications} />}
            />
            <Route path="/browse" element={<BrowsePage />} />
            <Route path="/reports/:id" element={<ReportDetailPage />} />
            <Route path="/matches" element={<MatchesPage />} />
            <Route
              path="/investigations/:id"
              element={<InvestigationDetailPage onRefreshNotifications={refreshNotifications} />}
            />
            <Route
              path="/verification"
              element={<VerificationPage onRefreshNotifications={refreshNotifications} />}
            />
            <Route
              path="/notifications"
              element={<NotificationsPage onRefreshNotifications={refreshNotifications} />}
            />
            <Route path="/recovery" element={<RecoveryPage />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
}

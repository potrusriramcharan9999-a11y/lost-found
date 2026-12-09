import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { api } from './api/client.js';
import { AuthProvider } from './context/AuthContext.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { Footer, Navbar } from './components/Navbar.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { WorkspacePage } from './pages/WorkspacePage.jsx';
import { ReportPage } from './pages/ReportPage.jsx';
import { ReportDetailPage } from './pages/ReportDetailPage.jsx';
import { BrowsePage } from './pages/BrowsePage.jsx';
import { MatchesPage } from './pages/MatchesPage.jsx';
import { InvestigationDetailPage } from './pages/InvestigationDetailPage.jsx';
import { VerificationPage } from './pages/VerificationPage.jsx';
import { NotificationsPage } from './pages/NotificationsPage.jsx';
import { RecoveryPage } from './pages/RecoveryPage.jsx';

function AppShell() {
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
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#151514]">
      <Navbar unreadCount={unreadCount} />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/browse" element={<BrowsePage />} />
          <Route path="/reports/:id" element={<ReportDetailPage />} />
          <Route path="/matches" element={<MatchesPage />} />
          <Route
            path="/investigations/:id"
            element={<InvestigationDetailPage onRefreshNotifications={refreshNotifications} />}
          />

          <Route
            path="/workspace"
            element={
              <ProtectedRoute>
                <WorkspacePage onRefreshNotifications={refreshNotifications} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/report/lost"
            element={
              <ProtectedRoute>
                <ReportPage mode="lost" onCreated={refreshNotifications} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/report/found"
            element={
              <ProtectedRoute>
                <ReportPage mode="found" onCreated={refreshNotifications} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/verification"
            element={
              <ProtectedRoute>
                <VerificationPage onRefreshNotifications={refreshNotifications} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage onRefreshNotifications={refreshNotifications} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recovery"
            element={
              <ProtectedRoute>
                <RecoveryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}

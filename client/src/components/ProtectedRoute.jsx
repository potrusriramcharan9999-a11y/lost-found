import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="max-w-[960px] mx-auto px-6 py-20">
        <div className="h-8 w-52 bg-[#EFECE4] animate-pulse" />
        <div className="mt-6 h-48 bg-white border border-[#E5E2D9] animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }

  return children;
}

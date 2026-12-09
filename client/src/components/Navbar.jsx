import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Bell, Compass, LogIn, Menu, Plus, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const NAV_ITEMS = [
  { to: '/workspace', label: 'Workspace' },
  { to: '/browse', label: 'Browse' },
  { to: '/matches', label: 'Matches' },
  { to: '/verification', label: 'Verification' },
  { to: '/recovery', label: 'Recovery' },
];

export function Navbar({ unreadCount = 0 }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const isLanding = location.pathname === '/';
  const { user } = useAuth();

  return (
    <header
      className={`sticky top-0 z-40 border-b border-[#E5E2D9] transition-colors ${
        isLanding ? 'bg-[#FAF9F6]/90 backdrop-blur-md' : 'bg-[#FAF9F6]'
      }`}
    >
      <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-6">
        <Link to="/" className="flex items-center gap-3 group shrink-0">
          <span className="w-7 h-7 rounded-sm bg-[#151514] text-[#FAF9F6] flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
            <Compass className="w-4 h-4 text-[#FAF9F6]" strokeWidth={1.75} />
          </span>
          <span className="flex items-baseline gap-2">
            <span className="text-[15px] font-semibold tracking-[0.14em] uppercase text-[#151514]">
              FINDORA
            </span>
            <span className="hidden sm:inline text-[11px] font-mono-code text-[#8C8A83]">
              DETECTIVE
            </span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `px-3.5 py-1.5 text-[13px] font-medium transition-colors rounded-sm ${
                  isActive
                    ? 'text-[#1D4ED8] bg-[#EFF4FF]'
                    : 'text-[#5C5B57] hover:text-[#151514] hover:bg-[#F3F1EB]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            to="/notifications"
            aria-label="Notifications"
            className="relative p-2 text-[#5C5B57] hover:text-[#151514] hover:bg-[#F3F1EB] rounded-sm transition-colors"
          >
            <Bell className="w-4 h-4" strokeWidth={1.75} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-[#1D4ED8] text-white text-[10px] font-mono-code">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Link>

          <Link
            to="/report/found"
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-medium border border-[#D8D4C9] bg-white text-[#151514] hover:border-[#151514] rounded-sm transition-colors"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            Found Item
          </Link>

          <Link
            to="/report/lost"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-medium bg-[#151514] text-[#FAF9F6] hover:bg-[#1D4ED8] rounded-sm transition-colors"
          >
            Report Lost
          </Link>

          {user ? (
            <Link
              to="/profile"
              title={`Signed in as ${user.email}`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium border border-[#E5E2D9] bg-[#FAF9F6] text-[#151514] hover:border-[#151514] rounded-sm transition-colors"
            >
              <User className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span className="max-w-[96px] truncate">{user.name}</span>
            </Link>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium border border-[#D8D4C9] bg-white text-[#5C5B57] hover:text-[#151514] hover:border-[#151514] rounded-sm transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 text-[#151514] hover:bg-[#F3F1EB] rounded-sm"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#E5E2D9] bg-[#FAF9F6] px-6 py-4 space-y-2">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block px-3 py-2 text-sm font-medium rounded-sm ${
                  isActive ? 'bg-[#EFF4FF] text-[#1D4ED8]' : 'text-[#5C5B57] hover:bg-[#F3F1EB]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <div className="pt-2 border-t border-[#E5E2D9] flex gap-2">
            <Link
              to="/report/found"
              onClick={() => setMobileOpen(false)}
              className="flex-1 text-center py-2 text-sm font-medium border border-[#D8D4C9] bg-white rounded-sm"
            >
              Report Found
            </Link>
            <Link
              to="/notifications"
              onClick={() => setMobileOpen(false)}
              className="flex-1 text-center py-2 text-sm font-medium border border-[#D8D4C9] bg-white rounded-sm"
            >
              Alerts ({unreadCount})
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-[#E5E2D9] bg-[#FAF9F6] mt-24">
      <div className="max-w-[1280px] mx-auto px-6 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase text-[#151514]">
            <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
            FINDORA — AI Lost &amp; Found Detective
          </div>
          <p className="mt-2 text-sm text-[#5C5B57]">
            Every lost item has a story. Let AI find its way home.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-[#5C5B57]">
          <Link to="/workspace" className="hover:text-[#151514]">
            Investigation Workspace
          </Link>
          <Link to="/matches" className="hover:text-[#151514]">
            Matching Engine
          </Link>
          <Link to="/verification" className="hover:text-[#151514]">
            Privacy Verification
          </Link>
          <Link to="/recovery" className="hover:text-[#151514]">
            Recovery Ledger
          </Link>
        </div>
      </div>
    </footer>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ArrowRight } from 'lucide-react';
import { api } from '../api/client.js';
import { DemoBadge, formatExactTime } from '../components/StatusPill.jsx';

export function NotificationsPage({ onRefreshNotifications }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications || []);
      onRefreshNotifications?.();
    } finally {
      setLoading(false);
    }
  }, [onRefreshNotifications]);

  useEffect(() => {
    load();
  }, [load]);

  async function markRead(id) {
    await api.markNotificationRead(id);
    await load();
  }

  async function markAllRead() {
    await api.markAllNotificationsRead();
    await load();
  }

  return (
    <div className="max-w-[960px] mx-auto px-6 py-10 lg:py-14 space-y-8 animate-reveal">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E5E2D9]">
        <div>
          <span className="text-[11px] font-mono-code uppercase tracking-[0.16em] text-[#1D4ED8]">
            NOTIFICATION AGENT INBOX
          </span>
          <h1 className="mt-2 text-[34px] font-semibold tracking-[-0.025em] text-[#151514]">
            Investigation Alerts
          </h1>
          <p className="mt-1.5 text-[15px] text-[#5C5B57]">
            Real in-app alerts dispatched automatically on match discoveries, verification
            updates, handover scheduling, and recovery confirmations.
          </p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium bg-white border border-[#D8D4C9] hover:border-[#151514] rounded-sm cursor-pointer"
        >
          <CheckCheck className="w-4 h-4" /> Mark All Read
        </button>
      </div>

      {loading ? (
        <div className="h-48 bg-white border border-[#E5E2D9] animate-pulse" />
      ) : notifications.length === 0 ? (
        <div className="bg-white border border-[#E5E2D9] p-12 text-center">
          <Bell className="w-6 h-6 mx-auto text-[#8C8A83]" />
          <p className="mt-3 text-[15px] text-[#5C5B57]">No notifications yet.</p>
        </div>
      ) : (
        <div className="bg-white border border-[#E5E2D9] divide-y divide-[#E5E2D9]">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                n.isRead ? 'bg-white' : 'bg-[#FAF9F6]'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#1D4ED8]" />}
                  <span className="text-[11px] font-mono-code uppercase text-[#1D4ED8]">
                    {n.eventType.replace(/_/g, ' ')}
                  </span>
                  <span className="text-[11px] font-mono-code text-[#8C8A83]">
                    {formatExactTime(n.createdAt)}
                  </span>
                  {n.isDemo && <DemoBadge />}
                </div>
                <h3 className="text-[16px] font-semibold text-[#151514]">{n.title}</h3>
                <p className="text-[13px] text-[#5C5B57] leading-relaxed">{n.message}</p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="px-3 py-1.5 text-[12px] border border-[#D8D4C9] bg-white hover:border-[#151514] rounded-sm cursor-pointer"
                  >
                    Mark Read
                  </button>
                )}
                {n.relatedMatchId && (
                  <Link
                    to={`/investigations/${n.relatedMatchId}`}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 text-[12px] font-medium bg-[#151514] text-[#FAF9F6] hover:bg-[#1D4ED8] rounded-sm"
                  >
                    Inspect <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

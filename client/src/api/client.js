const BASE = '';

async function request(url, options = {}) {
  const res = await fetch(`${BASE}${url}`, {
    credentials: 'include',
    ...options,
  });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  if (!res.ok) {
    const message =
      typeof data === 'object' && data?.error ? data.error : `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),
  dashboard: () => request('/api/dashboard'),

  // Auth & Profile
  getAuthConfig: () => request('/api/auth/config'),
  me: () => request('/api/auth/me'),
  register: (payload) =>
    request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  login: (payload) =>
    request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  loginWithGoogle: (credential) =>
    request('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential }),
    }),
  logout: () =>
    request('/api/auth/logout', {
      method: 'POST',
    }),
  updateProfile: (payload) =>
    request('/api/auth/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  getProfileSummary: () => request('/api/profile/summary'),

  // Vision & Reports
  analyzeImage: (file, hints = {}) => {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('hints', JSON.stringify(hints));
    return request('/api/vision/analyze', {
      method: 'POST',
      body: formData,
    });
  },

  getReports: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && v !== 'all') qs.set(k, v);
    });
    const query = qs.toString();
    return request(`/api/reports${query ? `?${query}` : ''}`);
  },

  getReport: (id) => request(`/api/reports/${encodeURIComponent(id)}`),

  createReport: (payload) =>
    request('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  updateReportAnalysis: (id, payload) =>
    request(`/api/reports/${encodeURIComponent(id)}/analysis`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  reanalyzeReport: (id) =>
    request(`/api/reports/${encodeURIComponent(id)}/reanalyze`, {
      method: 'POST',
    }),

  // Matches
  getMatches: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && v !== 'all') qs.set(k, v);
    });
    const query = qs.toString();
    return request(`/api/matches${query ? `?${query}` : ''}`);
  },

  getMatch: (id) => request(`/api/matches/${encodeURIComponent(id)}`),

  scanMatches: () =>
    request('/api/matches/scan', {
      method: 'POST',
    }),

  // Verifications
  getVerifications: () => request('/api/verifications'),

  startVerification: (payload) =>
    request('/api/verifications/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  submitVerification: (id, answers) =>
    request(`/api/verifications/${encodeURIComponent(id)}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers }),
    }),

  reviewVerification: (id, decision, reviewerNote) =>
    request(`/api/verifications/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, reviewerNote }),
    }),

  // Recovery
  getRecovery: () => request('/api/recovery'),

  arrangeHandover: (matchId, payload) =>
    request(`/api/recovery/${encodeURIComponent(matchId)}/handover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  completeRecovery: (matchId, notes) =>
    request(`/api/recovery/${encodeURIComponent(matchId)}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes }),
    }),

  // Notifications & Agents
  getNotifications: () => request('/api/notifications'),

  markNotificationRead: (id) =>
    request(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    }),

  markAllNotificationsRead: () =>
    request('/api/notifications/read-all', {
      method: 'POST',
    }),

  getAgentRuns: (limit = 40) => request(`/api/agents/runs?limit=${limit}`),

  resetDemo: () =>
    request('/api/demo/reset', {
      method: 'POST',
    }),
};

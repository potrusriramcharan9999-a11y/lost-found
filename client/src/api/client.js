const BASE = '';

async function request(url, options = {}) {
  const res = await fetch(`${BASE}${url}`, options);
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  if (!res.ok) {
    const message =
      typeof data === 'object' && data?.error ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),
  dashboard: () => request('/api/dashboard'),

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

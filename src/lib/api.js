const API_BASE = import.meta.env.VITE_API_URL || '';

export async function startSession() {
  return apiRequest('/api/session/start', {
    method: 'POST'
  });
}

export async function completeSession(sessionId, checks) {
  return apiRequest('/api/session/complete', {
    method: 'POST',
    body: JSON.stringify({
      session_id: sessionId,
      checks
    })
  });
}

export async function getSession(sessionId) {
  return apiRequest(`/api/session/${sessionId}`);
}

export async function getAdminStats() {
  return apiRequest('/api/admin/stats');
}

export async function getVerification(verificationId) {
  return apiRequest(`/api/session/verify/${encodeURIComponent(verificationId)}`);
}

export async function getTrustHistory(device) {
  return apiRequest('/api/session/history', {
    method: 'POST',
    body: JSON.stringify({ device })
  });
}

export async function getOrgStats() {
  return apiRequest('/api/admin/org');
}

export async function createApiKey(label) {
  return apiRequest('/api/dev/keys', { method: 'POST', body: JSON.stringify({ label }) });
}

export async function listApiKeys() {
  return apiRequest('/api/dev/keys');
}

export async function saveWebhook(payload) {
  return apiRequest('/api/dev/webhooks', { method: 'POST', body: JSON.stringify(payload) });
}

export async function listWebhooks() {
  return apiRequest('/api/dev/webhooks');
}

export async function testWebhook(url, event) {
  return apiRequest('/api/dev/webhooks/test', { method: 'POST', body: JSON.stringify({ url, event }) });
}

export async function runPlayground(method, path) {
  return apiRequest(path, { method });
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.error || `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return data;
}

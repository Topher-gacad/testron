/**
 * API client for communicating with the Testron backend.
 * Centralizes fetch calls, error handling, and auth token injection.
 */

import { getToken, clearAuth } from './auth.js';

const BASE_URL = '/api';

async function request(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const token = getToken();

  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    ...options,
  };

  if (config.body && typeof config.body === 'object') {
    config.body = JSON.stringify(config.body);
  }

  const res = await fetch(url, config);
  const data = await res.json();

  // If unauthorized, throw specific error (let App.jsx handle logout logic)
  if (res.status === 401 && !path.startsWith('/auth')) {
    throw new Error('Authentication required. Please log in again.');
  }

  if (!res.ok) {
    throw new Error(data.message || `Request failed with status ${res.status}`);
  }

  return data;
}

export const api = {
  // Auth (no token needed)
  authStatus: () => request('/auth/status'),
  authSetup: (username, password) => request('/auth/setup', { method: 'POST', body: { username, password } }),
  authLogin: (username, password) => request('/auth/login', { method: 'POST', body: { username, password } }),

  // Health
  health: () => request('/health'),

  // Settings
  getSettings: () => request('/settings'),
  updateSettings: (settings) => request('/settings', { method: 'PUT', body: settings }),

  // Test cases
  getTests: () => request('/tests'),
  getTest: (id) => request(`/tests/${id}`),
  createTest: (test) => request('/tests', { method: 'POST', body: test }),
  updateTest: (id, test) => request(`/tests/${id}`, { method: 'PUT', body: test }),
  deleteTest: (id) => request(`/tests/${id}`, { method: 'DELETE' }),

  // Test suites
  getSuites: () => request('/suites'),
  getSuite: (id) => request(`/suites/${id}`),
  createSuite: (suite) => request('/suites', { method: 'POST', body: suite }),
  updateSuite: (id, suite) => request(`/suites/${id}`, { method: 'PUT', body: suite }),
  deleteSuite: (id) => request(`/suites/${id}`, { method: 'DELETE' }),

  // Test runs
  getRuns: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/runs${query ? `?${query}` : ''}`);
  },
  getRun: (id) => request(`/runs/${id}`),
  deleteRun: (id) => request(`/runs/${id}`, { method: 'DELETE' }),

  // AI
  aiStatus: () => request('/ai/status'),
  aiGenerate: (url, prompt) => request('/ai/generate', { method: 'POST', body: { url, prompt } }),
  aiAnalyze: (url) => request('/ai/analyze', { method: 'POST', body: { url } }),
};

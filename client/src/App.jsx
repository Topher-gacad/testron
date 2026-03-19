/**
 * Root application component.
 * Handles auth flow — shows login/setup screen when not authenticated,
 * then the main app layout with sidebar when logged in.
 */

import { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar.jsx';
import { useWebSocket } from './hooks/useWebSocket.js';
import { isAuthenticated, clearAuth, getUser } from './lib/auth.js';
import { api } from './lib/api.js';
import AuthPage from './pages/AuthPage.jsx';
import Dashboard from './pages/Dashboard.jsx';
import TestRunner from './pages/TestRunner.jsx';
import TestCases from './pages/TestCases.jsx';
import TestSuites from './pages/TestSuites.jsx';
import RunHistory from './pages/RunHistory.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

export default function App() {
  const ws = useWebSocket();
  const [authState, setAuthState] = useState('loading'); // loading, auth, setup, login
  const [username, setUsername] = useState(getUser() || '');

  useEffect(() => {
    checkAuth();
  }, []);

  async function checkAuth() {
    // If we have a token, verify it with an authenticated endpoint
    if (isAuthenticated()) {
      try {
        // Try an authenticated call — if token is valid, we're good
        await api.getSettings();
        setUsername(getUser() || '');
        setAuthState('auth');
        return;
      } catch (err) {
        // Only clear auth if it's actually a 401, not a network error
        if (err.message?.includes('Authentication') || err.message?.includes('expired')) {
          clearAuth();
        } else {
          // Network error — server might still be starting, trust the token
          setUsername(getUser() || '');
          setAuthState('auth');
          return;
        }
      }
    }

    // No valid token — check if setup is needed
    try {
      const status = await api.authStatus();
      setAuthState(status.isSetup ? 'login' : 'setup');
    } catch {
      // Server might not be running — retry in a moment
      setTimeout(checkAuth, 2000);
    }
  }

  function handleAuthenticated() {
    setUsername(getUser() || '');
    setAuthState('auth');
  }

  function handleLogout() {
    clearAuth();
    setAuthState('login');
  }

  // Loading
  if (authState === 'loading') {
    return (
      <div className="min-h-screen bg-surface-0 flex items-center justify-center">
        <div className="text-sm text-zinc-500">Loading...</div>
      </div>
    );
  }

  // Auth screens
  if (authState === 'setup' || authState === 'login') {
    return (
      <AuthPage
        isSetup={authState === 'login'}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  // Main app
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar wsConnected={ws.connected} username={username} onLogout={handleLogout} />
      <main className="flex-1 overflow-y-auto bg-surface-0 p-8">
        <div className="max-w-7xl mx-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/runner" element={<TestRunner ws={ws} />} />
            <Route path="/tests" element={<TestCases />} />
            <Route path="/suites" element={<TestSuites />} />
            <Route path="/history" element={<RunHistory />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

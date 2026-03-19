/**
 * Authentication page — Login or first-time setup.
 * Shown before the main app when user is not authenticated.
 */

import { useState } from 'react';
import { Zap, Eye, EyeOff } from 'lucide-react';
import { api } from '../lib/api.js';
import { setAuth } from '../lib/auth.js';

export default function AuthPage({ isSetup, onAuthenticated }) {
  const [mode, setMode] = useState(isSetup ? 'login' : 'setup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password.trim()) {
      setError('Username and password are required');
      return;
    }

    if (mode === 'setup' && password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (mode === 'setup' && password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);

    try {
      const result = mode === 'setup'
        ? await api.authSetup(username, password)
        : await api.authLogin(username, password);

      setAuth(result.token, result.username);
      onAuthenticated();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface-0 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 bg-brand-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-brand-600/20">
            <Zap className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Testron</h1>
          <p className="text-sm text-zinc-500 mt-1">AI-Powered QA Testing Platform</p>
        </div>

        {/* Auth card */}
        <div className="bg-surface-1 border border-zinc-800 rounded-2xl p-6 shadow-xl">
          <h2 className="text-lg font-semibold text-white mb-1">
            {mode === 'setup' ? 'Create Your Account' : 'Welcome Back'}
          </h2>
          <p className="text-sm text-zinc-500 mb-6">
            {mode === 'setup'
              ? 'Set up your Testron credentials to get started'
              : 'Sign in to access your testing workspace'}
          </p>

          {error && (
            <div className="mb-4 px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5 font-medium">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-4 py-2.5 text-sm text-zinc-200 outline-none focus:border-brand-600 placeholder:text-zinc-600 transition-colors"
                autoFocus
                required
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1.5 font-medium">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-4 py-2.5 pr-10 text-sm text-zinc-200 outline-none focus:border-brand-600 placeholder:text-zinc-600 transition-colors"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'setup' && (
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5 font-medium">Confirm Password</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm your password"
                  className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-4 py-2.5 text-sm text-zinc-200 outline-none focus:border-brand-600 placeholder:text-zinc-600 transition-colors"
                  required
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              {loading
                ? (mode === 'setup' ? 'Creating Account...' : 'Signing In...')
                : (mode === 'setup' ? 'Create Account' : 'Sign In')}
            </button>
          </form>

          {isSetup && mode === 'login' && (
            <p className="text-center text-xs text-zinc-600 mt-4">
              Forgot your credentials? Delete <code className="text-zinc-500">server/testron.db</code> to reset.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

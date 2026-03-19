/**
 * Settings page — Configure AI provider, browser options, and app preferences.
 * Supports Qwen (Ollama), Claude API, and manual mode.
 */

import { useEffect, useState } from 'react';
import { Save, CheckCircle, Cpu, Cloud, Ban, RefreshCw } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import { api } from '../lib/api.js';

export default function SettingsPage() {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [ollamaStatus, setOllamaStatus] = useState('unknown');

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    try {
      const data = await api.getSettings();
      setSettings(data);
    } catch (err) {
      console.error('Failed to load settings:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const updated = await api.updateSettings(settings);
      setSettings(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error('Failed to save settings:', err);
    } finally {
      setSaving(false);
    }
  }

  async function checkOllama() {
    setOllamaStatus('checking');
    try {
      const res = await fetch(`${settings.ollama_host}/api/tags`);
      if (res.ok) {
        const data = await res.json();
        const hasModel = data.models?.some((m) => m.name.includes('qwen'));
        setOllamaStatus(hasModel ? 'connected' : 'no-model');
      } else {
        setOllamaStatus('error');
      }
    } catch {
      setOllamaStatus('error');
    }
  }

  function updateSetting(key, value) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  const providers = [
    { id: 'none', label: 'Manual Only', desc: 'No AI — paste tests manually', icon: Ban },
    { id: 'ollama', label: 'Qwen (Local)', desc: 'Free, runs on your GPU via Ollama', icon: Cpu },
    { id: 'claude', label: 'Claude API', desc: 'Cloud AI — higher accuracy, pay per use', icon: Cloud },
  ];

  if (loading) {
    return <div className="text-center py-12 text-sm text-zinc-500">Loading settings...</div>;
  }

  return (
    <div>
      <PageHeader title="Settings" description="Configure AI, browser, and application settings">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
        >
          {saved ? (
            <>
              <CheckCircle className="w-4 h-4" />
              Saved
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </>
          )}
        </button>
      </PageHeader>

      <div className="space-y-6 max-w-3xl">
        {/* AI Provider */}
        <section className="bg-surface-1 border border-zinc-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">AI Provider</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {providers.map(({ id, label, desc, icon: Icon }) => (
              <button
                key={id}
                onClick={() => updateSetting('ai_provider', id)}
                className={`text-left p-4 rounded-lg border transition-colors ${
                  settings.ai_provider === id
                    ? 'border-brand-500 bg-brand-600/10'
                    : 'border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <Icon className={`w-5 h-5 mb-2 ${settings.ai_provider === id ? 'text-brand-400' : 'text-zinc-500'}`} />
                <p className="text-sm font-medium text-zinc-200">{label}</p>
                <p className="text-xs text-zinc-500 mt-0.5">{desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Ollama Settings */}
        {settings.ai_provider === 'ollama' && (
          <section className="bg-surface-1 border border-zinc-800 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white mb-4">Ollama Configuration</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Ollama Host URL</label>
                <div className="flex gap-3">
                  <input
                    type="url"
                    value={settings.ollama_host || ''}
                    onChange={(e) => updateSetting('ollama_host', e.target.value)}
                    placeholder="http://192.168.1.100:11434"
                    className="flex-1 bg-surface-0 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-brand-600 font-mono"
                  />
                  <button
                    onClick={checkOllama}
                    className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm rounded-lg transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${ollamaStatus === 'checking' ? 'animate-spin' : ''}`} />
                    Test
                  </button>
                </div>
                {ollamaStatus === 'connected' && (
                  <p className="text-xs text-emerald-400 mt-1.5">Connected — Qwen model found</p>
                )}
                {ollamaStatus === 'no-model' && (
                  <p className="text-xs text-yellow-400 mt-1.5">Connected but Qwen model not found. Run: ollama pull qwen2.5-coder:14b</p>
                )}
                {ollamaStatus === 'error' && (
                  <p className="text-xs text-red-400 mt-1.5">Cannot connect. Make sure Ollama is running and the URL is correct.</p>
                )}
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Model Name</label>
                <input
                  type="text"
                  value={settings.ollama_model || ''}
                  onChange={(e) => updateSetting('ollama_model', e.target.value)}
                  placeholder="qwen2.5-coder:14b"
                  className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-brand-600 font-mono"
                />
              </div>
            </div>
          </section>
        )}

        {/* Claude API Settings */}
        {settings.ai_provider === 'claude' && (
          <section className="bg-surface-1 border border-zinc-800 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-white mb-4">Claude API Configuration</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">API Key</label>
                <input
                  type="password"
                  value={settings.claude_api_key || ''}
                  onChange={(e) => updateSetting('claude_api_key', e.target.value)}
                  placeholder="sk-ant-..."
                  className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-brand-600 font-mono"
                />
                <p className="text-xs text-zinc-600 mt-1.5">Get your key at console.anthropic.com</p>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Model</label>
                <select
                  value={settings.claude_model || 'claude-sonnet-4-20250514'}
                  onChange={(e) => updateSetting('claude_model', e.target.value)}
                  className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-brand-600"
                >
                  <option value="claude-sonnet-4-20250514">Claude Sonnet 4 (Recommended)</option>
                  <option value="claude-haiku-4-5-20251001">Claude Haiku 4.5 (Faster, cheaper)</option>
                </select>
              </div>
            </div>
          </section>
        )}

        {/* Browser Settings */}
        <section className="bg-surface-1 border border-zinc-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Browser Settings</h3>
          <div className="space-y-4">
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <p className="text-sm text-zinc-200">Headless Mode</p>
                <p className="text-xs text-zinc-500">Run browser without visible window (faster)</p>
              </div>
              <input
                type="checkbox"
                checked={settings.browser_headless === 'true'}
                onChange={(e) => updateSetting('browser_headless', e.target.checked ? 'true' : 'false')}
                className="w-9 h-5 bg-zinc-700 rounded-full appearance-none cursor-pointer relative
                  before:content-[''] before:absolute before:w-3.5 before:h-3.5 before:rounded-full
                  before:bg-zinc-400 before:top-[3px] before:left-[3px] before:transition-transform
                  checked:bg-brand-600 checked:before:bg-white checked:before:translate-x-4"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <p className="text-sm text-zinc-200">Screenshot on Failure</p>
                <p className="text-xs text-zinc-500">Automatically capture screenshot when a test fails</p>
              </div>
              <input
                type="checkbox"
                checked={settings.screenshot_on_failure === 'true'}
                onChange={(e) => updateSetting('screenshot_on_failure', e.target.checked ? 'true' : 'false')}
                className="w-9 h-5 bg-zinc-700 rounded-full appearance-none cursor-pointer relative
                  before:content-[''] before:absolute before:w-3.5 before:h-3.5 before:rounded-full
                  before:bg-zinc-400 before:top-[3px] before:left-[3px] before:transition-transform
                  checked:bg-brand-600 checked:before:bg-white checked:before:translate-x-4"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <p className="text-sm text-zinc-200">Video Recording</p>
                <p className="text-xs text-zinc-500">Record video of each test run</p>
              </div>
              <input
                type="checkbox"
                checked={settings.video_recording === 'true'}
                onChange={(e) => updateSetting('video_recording', e.target.checked ? 'true' : 'false')}
                className="w-9 h-5 bg-zinc-700 rounded-full appearance-none cursor-pointer relative
                  before:content-[''] before:absolute before:w-3.5 before:h-3.5 before:rounded-full
                  before:bg-zinc-400 before:top-[3px] before:left-[3px] before:transition-transform
                  checked:bg-brand-600 checked:before:bg-white checked:before:translate-x-4"
              />
            </label>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Default Timeout (ms)</label>
              <input
                type="number"
                value={settings.default_timeout || '30000'}
                onChange={(e) => updateSetting('default_timeout', e.target.value)}
                className="w-40 bg-surface-0 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-brand-600"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

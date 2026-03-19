/**
 * Test Suites page — Organize test cases into logical groups.
 * Create, edit, and manage suites.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Pencil, FolderOpen, ExternalLink } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import { api } from '../lib/api.js';

export default function TestSuites() {
  const [suites, setSuites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', target_url: '' });

  useEffect(() => {
    loadSuites();
  }, []);

  async function loadSuites() {
    try {
      const data = await api.getSuites();
      setSuites(data);
    } catch (err) {
      console.error('Failed to load suites:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!form.name || !form.target_url) return;
    try {
      await api.createSuite(form);
      setForm({ name: '', description: '', target_url: '' });
      setShowCreate(false);
      loadSuites();
    } catch (err) {
      console.error('Failed to create suite:', err);
    }
  }

  async function handleDelete(id, name) {
    if (!confirm(`Delete suite "${name}"? Tests will become unassigned.`)) return;
    try {
      await api.deleteSuite(id);
      setSuites((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      console.error('Failed to delete suite:', err);
    }
  }

  return (
    <div>
      <PageHeader
        title="Test Suites"
        description="Organize your tests into logical groups"
      >
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Suite
        </button>
      </PageHeader>

      {/* Create form */}
      {showCreate && (
        <form onSubmit={handleCreate} className="bg-surface-1 border border-zinc-800 rounded-xl p-5 mb-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Suite Name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Authentication Tests"
                className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-brand-600"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Target URL</label>
              <input
                type="url"
                value={form.target_url}
                onChange={(e) => setForm({ ...form, target_url: e.target.value })}
                placeholder="https://your-app.com"
                className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-brand-600"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Description</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Tests for login, signup, and password reset flows"
              className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-brand-600"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="submit"
              className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition-colors"
            >
              Create Suite
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium rounded-lg transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Suites grid */}
      {loading ? (
        <div className="text-center py-12 text-sm text-zinc-500">Loading suites...</div>
      ) : suites.length === 0 ? (
        <div className="bg-surface-1 border border-zinc-800 rounded-xl px-5 py-12 text-center">
          <FolderOpen className="w-10 h-10 text-zinc-700 mx-auto mb-3" />
          <p className="text-sm text-zinc-400">No test suites yet</p>
          <p className="text-xs text-zinc-600 mt-1">Create a suite to organize your tests</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {suites.map((suite) => (
            <div
              key={suite.id}
              className="bg-surface-1 border border-zinc-800 rounded-xl p-5 hover:border-zinc-700 transition-colors group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-purple-400" />
                  <h3 className="text-sm font-semibold text-white">{suite.name}</h3>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handleDelete(suite.id, suite.name)}
                    className="p-1.5 text-zinc-500 hover:text-red-400 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {suite.description && (
                <p className="text-xs text-zinc-500 mb-3 line-clamp-2">{suite.description}</p>
              )}
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>{suite.test_count} test{suite.test_count !== 1 ? 's' : ''}</span>
                <span className="font-mono truncate max-w-[150px]">{suite.target_url}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

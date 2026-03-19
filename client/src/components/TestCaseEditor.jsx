/**
 * Test Case editor modal.
 * Create or edit a test case with name, description, target URL,
 * suite assignment, and Playwright code via Monaco editor.
 */

import { useState, useEffect } from 'react';
import Modal from './Modal.jsx';
import CodeEditor from './CodeEditor.jsx';
import { api } from '../lib/api.js';

const DEFAULT_CODE = `// Write your Playwright test code here
// Available: page, context, browser, assert, addStep

await page.goto(page.url() || 'https://example.com');

const title = await page.title();
addStep('info', 'Page title: ' + title);
`;

export default function TestCaseEditor({ open, onClose, onSaved, editTest = null }) {
  const [form, setForm] = useState({
    name: '',
    description: '',
    target_url: 'https://',
    suite_id: '',
    code: DEFAULT_CODE,
  });
  const [suites, setSuites] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Load suites for the dropdown
  useEffect(() => {
    if (open) {
      api.getSuites().then(setSuites).catch(() => {});
    }
  }, [open]);

  // Populate form when editing
  useEffect(() => {
    if (editTest) {
      setForm({
        name: editTest.name || '',
        description: editTest.description || '',
        target_url: editTest.target_url || 'https://',
        suite_id: editTest.suite_id || '',
        code: editTest.code || DEFAULT_CODE,
      });
    } else {
      setForm({
        name: '',
        description: '',
        target_url: 'https://',
        suite_id: '',
        code: DEFAULT_CODE,
      });
    }
    setError('');
  }, [editTest, open]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.code.trim() || !form.target_url.trim()) {
      setError('Name, target URL, and code are required');
      return;
    }

    setSaving(true);
    setError('');

    try {
      if (editTest) {
        await api.updateTest(editTest.id, form);
      } else {
        await api.createTest(form);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={editTest ? 'Edit Test Case' : 'New Test Case'} wide>
      <form onSubmit={handleSubmit}>
        <div className="px-6 py-4 space-y-4">
          {error && (
            <div className="px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-xs text-red-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Test Name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Login flow — happy path"
                className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-brand-600 placeholder:text-zinc-600"
                autoFocus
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
                className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-brand-600 font-mono placeholder:text-zinc-600"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Description</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Verifies that users can log in with valid credentials"
                className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-brand-600 placeholder:text-zinc-600"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Test Suite</label>
              <select
                value={form.suite_id}
                onChange={(e) => setForm({ ...form, suite_id: e.target.value })}
                className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-brand-600"
              >
                <option value="">No suite (standalone)</option>
                {suites.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Code editor */}
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Test Code</label>
            <div className="h-72 border border-zinc-800 rounded-lg overflow-hidden">
              <CodeEditor
                value={form.code}
                onChange={(val) => setForm({ ...form, code: val || '' })}
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
          >
            {saving ? 'Saving...' : editTest ? 'Update Test' : 'Create Test'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

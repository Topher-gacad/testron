/**
 * Test Cases page — List, create, edit, delete, and run saved test cases.
 * Full CRUD with modal editor and direct run integration.
 */

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Trash2, Pencil, Play, Search, FlaskConical, Copy } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import TestCaseEditor from '../components/TestCaseEditor.jsx';
import { api } from '../lib/api.js';

export default function TestCases() {
  const [tests, setTests] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTest, setEditingTest] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadTests();
  }, []);

  async function loadTests() {
    try {
      const data = await api.getTests();
      setTests(data);
    } catch (err) {
      console.error('Failed to load tests:', err);
    } finally {
      setLoading(false);
    }
  }

  function handleCreate() {
    setEditingTest(null);
    setEditorOpen(true);
  }

  function handleEdit(test) {
    setEditingTest(test);
    setEditorOpen(true);
  }

  function handleRun(test) {
    // Navigate to runner with the test code pre-loaded
    navigate('/runner', {
      state: {
        code: test.code,
        targetUrl: test.target_url,
        testCaseId: test.id,
        testName: test.name,
      },
    });
  }

  async function handleDuplicate(test) {
    try {
      await api.createTest({
        name: `${test.name} (copy)`,
        description: test.description,
        code: test.code,
        target_url: test.target_url,
        suite_id: test.suite_id,
      });
      loadTests();
    } catch (err) {
      console.error('Failed to duplicate test:', err);
    }
  }

  async function handleDelete(id, name) {
    if (!confirm(`Delete test "${name}"? This cannot be undone.`)) return;
    try {
      await api.deleteTest(id);
      setTests((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      console.error('Failed to delete test:', err);
    }
  }

  const filtered = tests.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.target_url.toLowerCase().includes(search.toLowerCase()) ||
      (t.description || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader
        title="Test Cases"
        description={`${tests.length} test${tests.length !== 1 ? 's' : ''} saved`}
      >
        <button
          onClick={handleCreate}
          className="flex items-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Test
        </button>
      </PageHeader>

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tests by name, URL, or description..."
          className="w-full bg-surface-1 border border-zinc-800 rounded-lg pl-10 pr-4 py-2.5 text-sm text-zinc-200 outline-none focus:border-brand-600 placeholder:text-zinc-600"
        />
      </div>

      {/* Tests list */}
      <div className="bg-surface-1 border border-zinc-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="px-5 py-12 text-center text-sm text-zinc-500">Loading tests...</div>
        ) : filtered.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <FlaskConical className="w-10 h-10 text-zinc-700 mx-auto mb-3" />
            <p className="text-sm text-zinc-400">
              {search ? 'No tests match your search' : 'No test cases yet'}
            </p>
            <p className="text-xs text-zinc-600 mt-1">
              {search ? (
                'Try a different search term'
              ) : (
                <>
                  Click <span className="text-brand-400">New Test</span> to create one, or save from the{' '}
                  <Link to="/runner" className="text-brand-400 hover:underline">Test Runner</Link>
                </>
              )}
            </p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-zinc-800 text-xs text-zinc-500 uppercase tracking-wider">
                <th className="text-left px-5 py-3 font-medium">Name</th>
                <th className="text-left px-5 py-3 font-medium">Target URL</th>
                <th className="text-left px-5 py-3 font-medium">Suite</th>
                <th className="text-left px-5 py-3 font-medium">Updated</th>
                <th className="text-right px-5 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {filtered.map((test) => (
                <tr key={test.id} className="hover:bg-zinc-800/20 transition-colors group">
                  <td className="px-5 py-3.5">
                    <button
                      onClick={() => handleEdit(test)}
                      className="text-left"
                    >
                      <span className="text-sm text-zinc-200 font-medium hover:text-brand-400 transition-colors">
                        {test.name}
                      </span>
                      {test.description && (
                        <p className="text-xs text-zinc-500 mt-0.5 truncate max-w-xs">{test.description}</p>
                      )}
                    </button>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="text-xs text-zinc-400 font-mono truncate block max-w-[200px]">
                      {test.target_url}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    {test.suite_name ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-purple-500/10 text-purple-400">
                        {test.suite_name}
                      </span>
                    ) : (
                      <span className="text-xs text-zinc-600">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="text-xs text-zinc-500">
                      {new Date(test.updated_at).toLocaleDateString()}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleRun(test)}
                        title="Run this test"
                        className="p-2 text-zinc-500 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleEdit(test)}
                        title="Edit test"
                        className="p-2 text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDuplicate(test)}
                        title="Duplicate test"
                        className="p-2 text-zinc-500 hover:text-blue-400 hover:bg-blue-500/10 rounded-lg transition-colors"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(test.id, test.name)}
                        title="Delete test"
                        className="p-2 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Editor modal */}
      <TestCaseEditor
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        onSaved={loadTests}
        editTest={editingTest}
      />
    </div>
  );
}

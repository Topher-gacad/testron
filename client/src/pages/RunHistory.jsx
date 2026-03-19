/**
 * Run History page — View past test runs with their step-by-step results.
 * Click any run to expand and see detailed steps, errors, and screenshots.
 */

import { useEffect, useState } from 'react';
import {
  History, Trash2, ChevronDown, ChevronRight, CheckCircle,
  XCircle, ImageIcon, Clock
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { api } from '../lib/api.js';

export default function RunHistory() {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    loadRuns();
  }, []);

  async function loadRuns() {
    try {
      const data = await api.getRuns({ limit: 100 });
      setRuns(data);
    } catch (err) {
      console.error('Failed to load runs:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id) {
    try {
      await api.deleteRun(id);
      setRuns((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.error('Failed to delete run:', err);
    }
  }

  function toggleExpand(id) {
    setExpandedId(expandedId === id ? null : id);
  }

  const stepIcon = (type) => {
    switch (type) {
      case 'success': return <CheckCircle className="w-3 h-3 text-emerald-400 shrink-0" />;
      case 'error': return <XCircle className="w-3 h-3 text-red-400 shrink-0" />;
      case 'warning': return <XCircle className="w-3 h-3 text-yellow-400 shrink-0" />;
      default: return <div className="w-3 h-3 rounded-full border border-zinc-600 shrink-0" />;
    }
  };

  // Summary counts
  const totalPassed = runs.filter((r) => r.status === 'passed').length;
  const totalFailed = runs.filter((r) => r.status === 'failed').length;

  return (
    <div>
      <PageHeader
        title="Run History"
        description={`${runs.length} run${runs.length !== 1 ? 's' : ''} — ${totalPassed} passed, ${totalFailed} failed`}
      />

      <div className="bg-surface-1 border border-zinc-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="px-5 py-12 text-center text-sm text-zinc-500">Loading history...</div>
        ) : runs.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <History className="w-10 h-10 text-zinc-700 mx-auto mb-3" />
            <p className="text-sm text-zinc-400">No test runs recorded yet</p>
            <p className="text-xs text-zinc-600 mt-1">Run a test to see results here</p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/50">
            {runs.map((run) => (
              <div key={run.id}>
                {/* Run row */}
                <div
                  onClick={() => toggleExpand(run.id)}
                  className="px-5 py-3.5 flex items-center justify-between cursor-pointer hover:bg-zinc-800/20 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    {expandedId === run.id ? (
                      <ChevronDown className="w-4 h-4 text-zinc-500" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-zinc-500" />
                    )}
                    <StatusBadge status={run.status} />
                    <span className="text-sm text-zinc-200 font-medium">{run.test_name}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1 text-xs text-zinc-500">
                      <Clock className="w-3 h-3" />
                      {(run.duration_ms / 1000).toFixed(1)}s
                    </span>
                    <span className="text-xs text-zinc-500 w-36 text-right">
                      {new Date(run.started_at).toLocaleString()}
                    </span>
                    {run.screenshot_path && (
                      <a
                        href={`/artifacts/${run.screenshot_path}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="p-1.5 text-zinc-500 hover:text-brand-400"
                        title="View screenshot"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(run.id); }}
                      title="Delete run"
                      className="p-1.5 text-zinc-600 hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Expanded steps */}
                {expandedId === run.id && (
                  <div className="px-5 pb-4">
                    <div className="ml-8 bg-surface-0 border border-zinc-800 rounded-lg p-3 space-y-0.5">
                      {run.error_message && (
                        <div className="px-3 py-2 mb-2 bg-red-500/10 rounded-md text-xs text-red-300 font-mono">
                          Error: {run.error_message}
                        </div>
                      )}
                      {(run.steps || []).map((step, i) => (
                        <div
                          key={i}
                          className={`flex items-start gap-2 px-3 py-1 rounded text-xs font-mono ${
                            step.type === 'error' ? 'text-red-300' :
                            step.type === 'success' ? 'text-emerald-300' :
                            step.type === 'warning' ? 'text-yellow-300' :
                            'text-zinc-400'
                          }`}
                        >
                          {stepIcon(step.type)}
                          <span className="flex-1 break-words">{step.message}</span>
                          <span className="text-[10px] text-zinc-600 tabular-nums shrink-0">{step.timestamp}ms</span>
                        </div>
                      ))}
                      {(run.steps || []).length === 0 && (
                        <p className="text-xs text-zinc-500 px-3 py-2">No step details recorded</p>
                      )}
                    </div>

                    {/* Screenshot in expanded view */}
                    {run.screenshot_path && (
                      <div className="ml-8 mt-3">
                        <p className="text-xs text-zinc-500 mb-1.5">Failure Screenshot</p>
                        <a href={`/artifacts/${run.screenshot_path}`} target="_blank" rel="noopener noreferrer">
                          <img
                            src={`/artifacts/${run.screenshot_path}`}
                            alt="Failure screenshot"
                            className="max-w-md rounded-lg border border-zinc-700 hover:border-brand-500 transition-colors"
                          />
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Dashboard page — Overview of testing activity.
 * Shows stats cards, recent runs, and quick actions.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, FlaskConical, FolderOpen, History, TrendingUp, AlertCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { api } from '../lib/api.js';

export default function Dashboard() {
  const [stats, setStats] = useState({ tests: 0, suites: 0, runs: [], recentRuns: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStats() {
      try {
        const [tests, suites, runs] = await Promise.all([
          api.getTests(),
          api.getSuites(),
          api.getRuns({ limit: 10 }),
        ]);

        const passed = runs.filter((r) => r.status === 'passed').length;
        const failed = runs.filter((r) => r.status === 'failed').length;

        setStats({
          tests: tests.length,
          suites: suites.length,
          totalRuns: runs.length,
          passed,
          failed,
          passRate: runs.length > 0 ? Math.round((passed / runs.length) * 100) : 0,
          recentRuns: runs.slice(0, 5),
        });
      } catch (err) {
        console.error('Failed to load dashboard stats:', err);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, []);

  const statCards = [
    { label: 'Test Cases', value: stats.tests, icon: FlaskConical, color: 'text-brand-400', link: '/tests' },
    { label: 'Test Suites', value: stats.suites, icon: FolderOpen, color: 'text-purple-400', link: '/suites' },
    { label: 'Total Runs', value: stats.totalRuns || 0, icon: History, color: 'text-blue-400', link: '/history' },
    { label: 'Pass Rate', value: `${stats.passRate || 0}%`, icon: TrendingUp, color: 'text-emerald-400', link: '/history' },
  ];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Overview of your testing activity"
      >
        <Link
          to="/runner"
          className="flex items-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Play className="w-4 h-4" />
          Run Tests
        </Link>
      </PageHeader>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statCards.map(({ label, value, icon: Icon, color, link }) => (
          <Link
            key={label}
            to={link}
            className="bg-surface-1 border border-zinc-800 rounded-xl p-5 hover:border-zinc-700 transition-colors group"
          >
            <div className="flex items-center justify-between mb-3">
              <Icon className={`w-5 h-5 ${color}`} />
              <span className="text-xs text-zinc-600 group-hover:text-zinc-500">View</span>
            </div>
            <p className="text-2xl font-bold text-white">
              {loading ? '...' : value}
            </p>
            <p className="text-sm text-zinc-500 mt-1">{label}</p>
          </Link>
        ))}
      </div>

      {/* Recent Runs */}
      <div className="bg-surface-1 border border-zinc-800 rounded-xl">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Recent Test Runs</h3>
          <Link to="/history" className="text-xs text-brand-400 hover:text-brand-300">
            View all
          </Link>
        </div>
        <div className="divide-y divide-zinc-800">
          {loading ? (
            <div className="px-5 py-8 text-center text-sm text-zinc-500">Loading...</div>
          ) : stats.recentRuns.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <AlertCircle className="w-8 h-8 text-zinc-700 mx-auto mb-2" />
              <p className="text-sm text-zinc-500">No test runs yet</p>
              <p className="text-xs text-zinc-600 mt-1">
                Go to the <Link to="/runner" className="text-brand-400 hover:underline">Test Runner</Link> to execute your first test
              </p>
            </div>
          ) : (
            stats.recentRuns.map((run) => (
              <div key={run.id} className="px-5 py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <StatusBadge status={run.status} />
                  <span className="text-sm text-zinc-200">{run.test_name}</span>
                </div>
                <div className="flex items-center gap-4 text-xs text-zinc-500">
                  <span>{run.duration_ms}ms</span>
                  <span>{new Date(run.started_at).toLocaleString()}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

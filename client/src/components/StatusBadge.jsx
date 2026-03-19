/**
 * Status badge component for test run states.
 * Displays colored pill with status text.
 */

const statusConfig = {
  passed: { bg: 'bg-emerald-500/15', text: 'text-emerald-400', label: 'Passed' },
  failed: { bg: 'bg-red-500/15', text: 'text-red-400', label: 'Failed' },
  running: { bg: 'bg-blue-500/15', text: 'text-blue-400', label: 'Running' },
  pending: { bg: 'bg-zinc-500/15', text: 'text-zinc-400', label: 'Pending' },
  error: { bg: 'bg-orange-500/15', text: 'text-orange-400', label: 'Error' },
};

export default function StatusBadge({ status }) {
  const config = statusConfig[status] || statusConfig.pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${config.bg} ${config.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${status === 'running' ? 'animate-pulse' : ''} bg-current`} />
      {config.label}
    </span>
  );
}

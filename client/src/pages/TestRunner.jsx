/**
 * Test Runner page — Write/paste Playwright code and execute tests in real-time.
 * Features Monaco code editor with Playwright autocomplete,
 * live step-by-step results, screenshot viewer, and save functionality.
 * Accepts pre-loaded tests via navigation state from TestCases page.
 */

import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Play, Square, Save, CheckCircle, XCircle,
  Clock, ImageIcon, Loader2, RotateCcw
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import CodeEditor from '../components/CodeEditor.jsx';
import AIGeneratePanel from '../components/AIGeneratePanel.jsx';
import { api } from '../lib/api.js';

const STARTER_CODE = `// Testron — Write your Playwright test below
// Available: page, context, browser, assert, addStep
//
// 'page' is a Playwright Page with full API access.
// 'assert' has .equal(), .truthy(), .contains() helpers.
// 'addStep(type, message)' logs to the results panel.
//
// Example: Test a website
await page.goto('https://example.com');

const title = await page.title();
addStep('info', 'Page title: ' + title);

const heading = await page.locator('h1').textContent();
assert.contains(heading, 'Example', 'Homepage has correct heading');

addStep('success', 'All checks passed!');
`;

export default function TestRunner({ ws }) {
  const location = useLocation();
  const [code, setCode] = useState(STARTER_CODE);
  const [targetUrl, setTargetUrl] = useState('https://example.com');
  const [testCaseId, setTestCaseId] = useState(null);
  const [testName, setTestName] = useState('');
  const [running, setRunning] = useState(false);
  const [runId, setRunId] = useState(null);
  const [steps, setSteps] = useState([]);
  const [result, setResult] = useState(null);
  const [showSave, setShowSave] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saved, setSaved] = useState(false);
  const resultsEndRef = useRef(null);

  // Load test from navigation state (when clicking "Run" from Test Cases)
  useEffect(() => {
    if (location.state) {
      const { code: navCode, targetUrl: navUrl, testCaseId: navId, testName: navName } = location.state;
      if (navCode) setCode(navCode);
      if (navUrl) setTargetUrl(navUrl);
      if (navId) setTestCaseId(navId);
      if (navName) setTestName(navName);
      // Clear the state so refresh doesn't re-load
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  // Auto-scroll results
  useEffect(() => {
    resultsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [steps]);

  // Subscribe to WebSocket events
  useEffect(() => {
    if (!ws) return;

    const unsubs = [
      ws.subscribe('run-started', (msg) => {
        setRunId(msg.runId);
        setSteps([]);
        setResult(null);
        setRunning(true);
      }),
      ws.subscribe('run-step', (msg) => {
        setSteps((prev) => [...prev, msg.step]);
      }),
      ws.subscribe('run-completed', (msg) => {
        setResult(msg);
        setRunning(false);
      }),
      ws.subscribe('run-error', (msg) => {
        setResult({ status: 'error', error_message: msg.message });
        setRunning(false);
      }),
      ws.subscribe('run-cancelled', () => {
        setRunning(false);
      }),
    ];

    return () => unsubs.forEach((fn) => fn());
  }, [ws]);

  function handleRun() {
    if (!ws?.connected) return;
    setSteps([]);
    setResult(null);
    ws.send('run-test', { code, targetUrl, testCaseId });
  }

  function handleStop() {
    if (runId && ws?.connected) {
      ws.send('cancel-test', { runId });
    }
  }

  function handleReset() {
    setCode(STARTER_CODE);
    setTargetUrl('https://example.com');
    setTestCaseId(null);
    setTestName('');
    setSteps([]);
    setResult(null);
  }

  async function handleSave() {
    if (!saveName.trim()) return;
    try {
      await api.createTest({
        name: saveName,
        code,
        target_url: targetUrl,
        description: 'Saved from Test Runner',
      });
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
        setShowSave(false);
        setSaveName('');
      }, 1500);
    } catch (err) {
      console.error('Failed to save test:', err);
    }
  }

  const stepIcon = (type) => {
    switch (type) {
      case 'success': return <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />;
      case 'error': return <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />;
      case 'warning': return <XCircle className="w-3.5 h-3.5 text-yellow-400 shrink-0 mt-0.5" />;
      default: return <div className="w-3.5 h-3.5 rounded-full border-2 border-zinc-600 shrink-0 mt-0.5" />;
    }
  };

  return (
    <div className="h-[calc(100vh-6rem)] flex flex-col">
      <PageHeader
        title={testName ? `Running: ${testName}` : 'Test Runner'}
        description="Write or paste Playwright code and execute it — Ctrl+Enter to run"
      />

      {/* Target URL + actions bar */}
      <div className="flex gap-3 mb-4">
        <div className="flex-1 flex items-center bg-surface-1 border border-zinc-800 rounded-lg px-4">
          <span className="text-xs text-zinc-500 mr-3 shrink-0 font-medium">TARGET</span>
          <input
            type="url"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            placeholder="https://your-app.com"
            className="flex-1 bg-transparent text-sm text-zinc-200 py-2.5 outline-none placeholder:text-zinc-600 font-mono"
          />
        </div>

        <button
          onClick={handleReset}
          title="Reset editor"
          className="flex items-center gap-2 px-3 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 text-sm rounded-lg transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          onClick={() => setShowSave(!showSave)}
          className="flex items-center gap-2 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm font-medium rounded-lg transition-colors"
        >
          <Save className="w-4 h-4" />
          Save
        </button>

        <button
          onClick={running ? handleStop : handleRun}
          disabled={!ws?.connected}
          className={`flex items-center gap-2 px-6 py-2.5 text-white text-sm font-medium rounded-lg transition-colors ${
            running
              ? 'bg-red-600 hover:bg-red-700'
              : 'bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed'
          }`}
        >
          {running ? (
            <>
              <Square className="w-4 h-4" />
              Stop
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              Run Test
            </>
          )}
        </button>
      </div>

      {/* Save dialog */}
      {showSave && (
        <div className="flex gap-3 mb-4 items-center bg-surface-1 border border-zinc-800 rounded-lg px-4 py-3">
          <input
            type="text"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="Give this test a name..."
            className="flex-1 bg-transparent text-sm text-zinc-200 outline-none placeholder:text-zinc-600"
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            autoFocus
          />
          <button
            onClick={handleSave}
            disabled={!saveName.trim()}
            className="px-4 py-1.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-xs font-medium rounded-md transition-colors"
          >
            {saved ? 'Saved!' : 'Save Test'}
          </button>
          <button
            onClick={() => setShowSave(false)}
            className="px-3 py-1.5 text-zinc-500 hover:text-zinc-300 text-xs"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Editor + Results split */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-0">
        {/* Left column: AI panel + Code editor */}
        <div className="flex flex-col gap-4 min-h-0">
          {/* AI Generate Panel */}
          <AIGeneratePanel
            targetUrl={targetUrl}
            onCodeGenerated={(generatedCode) => setCode(generatedCode)}
          />

          {/* Code editor panel */}
          <div className="bg-surface-1 border border-zinc-800 rounded-xl overflow-hidden flex flex-col flex-1 min-h-0">
            <div className="px-4 py-2.5 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-zinc-400">Test Code</span>
                <span className="text-[10px] text-zinc-600 bg-zinc-800/50 px-2 py-0.5 rounded">JavaScript</span>
              </div>
              <span className="text-[10px] text-zinc-600">Ctrl+Enter to run</span>
            </div>
            <div className="flex-1 min-h-0">
              <CodeEditor
                value={code}
                onChange={(val) => setCode(val || '')}
                onRun={handleRun}
              />
            </div>
          </div>
        </div>

        {/* Results panel */}
        <div className="bg-surface-1 border border-zinc-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-zinc-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-zinc-400">Results</span>
              {running && (
                <span className="flex items-center gap-1.5 text-xs text-blue-400">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Running...
                </span>
              )}
              {result && !running && <StatusBadge status={result.status} />}
            </div>
            {result && (
              <div className="flex items-center gap-3 text-xs text-zinc-500">
                {result.duration_ms && (
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {(result.duration_ms / 1000).toFixed(1)}s
                  </span>
                )}
                {result.screenshot_path && (
                  <a
                    href={result.screenshot_path}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-brand-400 hover:text-brand-300"
                  >
                    <ImageIcon className="w-3 h-3" />
                    Screenshot
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 p-3 overflow-y-auto">
            {steps.length === 0 && !running ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <Play className="w-10 h-10 text-zinc-700 mb-3" />
                <p className="text-sm text-zinc-500">No results yet</p>
                <p className="text-xs text-zinc-600 mt-1">
                  Write your test code and press Ctrl+Enter to run
                </p>
              </div>
            ) : (
              <div className="space-y-0.5">
                {steps.map((step, i) => (
                  <div
                    key={i}
                    className={`flex items-start gap-2.5 px-3 py-1.5 rounded-md text-xs font-mono leading-5 ${
                      step.type === 'error'
                        ? 'bg-red-500/10 text-red-300'
                        : step.type === 'success'
                        ? 'bg-emerald-500/8 text-emerald-300'
                        : step.type === 'warning'
                        ? 'bg-yellow-500/10 text-yellow-300'
                        : step.type === 'log'
                        ? 'bg-blue-500/8 text-blue-300'
                        : 'text-zinc-400'
                    }`}
                  >
                    {stepIcon(step.type)}
                    <span className="flex-1 break-words min-w-0">{step.message}</span>
                    <span className="text-[10px] text-zinc-600 shrink-0 tabular-nums">
                      {step.timestamp}ms
                    </span>
                  </div>
                ))}
                <div ref={resultsEndRef} />
              </div>
            )}
          </div>

          {/* Error summary */}
          {result?.error_message && (
            <div className="px-4 py-3 border-t border-red-500/20 bg-red-500/5">
              <p className="text-xs font-semibold text-red-400 mb-1">Error</p>
              <p className="text-xs text-red-300 font-mono break-words leading-5">{result.error_message}</p>
            </div>
          )}

          {/* Screenshot preview */}
          {result?.screenshot_path && (
            <div className="px-4 py-3 border-t border-zinc-800">
              <p className="text-xs font-medium text-zinc-400 mb-2">Failure Screenshot</p>
              <a href={result.screenshot_path} target="_blank" rel="noopener noreferrer">
                <img
                  src={result.screenshot_path}
                  alt="Failure screenshot"
                  className="w-full rounded-lg border border-zinc-700 hover:border-brand-500 transition-colors cursor-pointer"
                />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

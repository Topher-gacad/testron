/**
 * AI Test Generation Panel.
 * Provides a UI for generating Playwright test code using Qwen or Claude.
 * Shows AI status, accepts optional prompt, displays generation progress.
 */

import { useState, useEffect } from 'react';
import { Sparkles, Loader2, AlertCircle, Cpu, Cloud, Ban, Zap } from 'lucide-react';
import { api } from '../lib/api.js';

export default function AIGeneratePanel({ targetUrl, onCodeGenerated }) {
  const [aiStatus, setAiStatus] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  // Check AI status on mount
  useEffect(() => {
    checkStatus();
  }, []);

  async function checkStatus() {
    try {
      const status = await api.aiStatus();
      setAiStatus(status);
    } catch {
      setAiStatus({ available: false, provider: 'none', message: 'Cannot check AI status' });
    }
  }

  async function handleGenerate() {
    if (!targetUrl || targetUrl === 'https://') {
      setError('Enter a target URL first');
      return;
    }

    setGenerating(true);
    setError('');
    setResult(null);

    try {
      const data = await api.aiGenerate(targetUrl, prompt);
      setResult(data);
      if (data.code) {
        onCodeGenerated(data.code);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  const providerIcon = () => {
    if (aiStatus?.provider === 'ollama') return <Cpu className="w-3.5 h-3.5" />;
    if (aiStatus?.provider === 'claude') return <Cloud className="w-3.5 h-3.5" />;
    return <Ban className="w-3.5 h-3.5" />;
  };

  return (
    <div className="bg-surface-1 border border-zinc-800 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-brand-400" />
          <span className="text-xs font-semibold text-white">AI Test Generator</span>
        </div>
        <div className="flex items-center gap-1.5">
          {providerIcon()}
          <span className={`text-[11px] ${aiStatus?.available ? 'text-emerald-400' : 'text-zinc-500'}`}>
            {aiStatus?.message || 'Checking...'}
          </span>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {/* Optional prompt */}
        <div>
          <label className="block text-[11px] text-zinc-500 mb-1.5">
            Instructions (optional) — tell the AI what to test
          </label>
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Test the admin login flow with valid credentials"
            className="w-full bg-surface-0 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 outline-none focus:border-brand-600 placeholder:text-zinc-600"
            onKeyDown={(e) => e.key === 'Enter' && !generating && handleGenerate()}
          />
        </div>

        {/* Generate button */}
        <button
          onClick={handleGenerate}
          disabled={generating || !aiStatus?.available}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
        >
          {generating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Analyzing page & generating tests...
            </>
          ) : (
            <>
              <Zap className="w-4 h-4" />
              Generate Test Code
            </>
          )}
        </button>

        {/* Error */}
        {error && (
          <div className="flex items-start gap-2 px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg">
            <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
            <p className="text-xs text-red-300">{error}</p>
          </div>
        )}

        {/* AI not configured hint */}
        {aiStatus && !aiStatus.available && (
          <div className="flex items-start gap-2 px-3 py-2 bg-zinc-800/50 rounded-lg">
            <AlertCircle className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
            <p className="text-xs text-zinc-400">
              {aiStatus.provider === 'none'
                ? 'Go to Settings → select Qwen (Ollama) or Claude as your AI provider'
                : aiStatus.message}
            </p>
          </div>
        )}

        {/* Success result */}
        {result && (
          <div className="space-y-2">
            <div className="px-3 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
              <p className="text-xs text-emerald-300 font-medium">{result.description}</p>
              <div className="flex gap-3 mt-1.5 text-[10px] text-zinc-500">
                <span>Page: {result.pageTitle}</span>
                <span>{result.formsFound} forms</span>
                <span>{result.buttonsFound} buttons</span>
                <span>{result.inputsFound} inputs</span>
              </div>
            </div>
            {result.steps?.length > 0 && (
              <div className="px-3 py-2 bg-zinc-800/50 rounded-lg">
                <p className="text-[10px] text-zinc-500 mb-1">Test steps:</p>
                <ol className="space-y-0.5">
                  {result.steps.map((step, i) => (
                    <li key={i} className="text-xs text-zinc-400 flex gap-2">
                      <span className="text-zinc-600 shrink-0">{i + 1}.</span>
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

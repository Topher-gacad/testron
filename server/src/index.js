/**
 * Testron Backend — Main entry point.
 * Express API server with WebSocket support for real-time test execution.
 * Serves REST API on port 3001 and WebSocket on the same port.
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { getDb, closeDb } from './db/schema.js';
import { errorHandler } from './middleware/errorHandler.js';
import { executeTest } from './services/playwrightRunner.js';
import settingsRouter from './routes/settings.js';
import testsRouter from './routes/tests.js';
import suitesRouter from './routes/suites.js';
import runsRouter from './routes/runs.js';
import aiRouter from './routes/ai.js';
import authRouter, { requireAuth } from './routes/auth.js';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = process.env.PORT || 3001;
const app = express();
const server = createServer(app);

// Middleware
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '10mb' }));

// Initialize database on startup
getDb();
console.log('[DB] SQLite database initialized');

// Auth routes (public — no auth required)
app.use('/api/auth', authRouter);

// Health check (public)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Protect all other API routes
app.use('/api', requireAuth);

// Protected API routes
app.use('/api/settings', settingsRouter);
app.use('/api/tests', testsRouter);
app.use('/api/suites', suitesRouter);
app.use('/api/runs', runsRouter);
app.use('/api/ai', aiRouter);

// Error handler (must be last)
app.use(errorHandler);

// Serve screenshots/videos as static files
const artifactsDir = path.join(__dirname, '..', 'artifacts');
app.use('/artifacts', express.static(artifactsDir));

// WebSocket server for real-time test execution
const wss = new WebSocketServer({ server, path: '/ws' });

// Track active test runs so they can be cancelled
const activeRuns = new Map();

wss.on('connection', (ws) => {
  console.log('[WS] Client connected');

  function send(type, payload = {}) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify({ type, ...payload }));
    }
  }

  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data.toString());
      console.log('[WS] Received:', message.type);

      if (message.type === 'ping') {
        send('pong');
      }

      // Execute a test
      if (message.type === 'run-test') {
        const { code, targetUrl, testCaseId } = message;

        if (!code) {
          send('error', { message: 'No test code provided' });
          return;
        }

        // Get current settings
        const db = getDb();
        const settingRows = db.prepare('SELECT key, value FROM settings').all();
        const settings = {};
        for (const row of settingRows) {
          settings[row.key] = row.value;
        }

        // Create abort controller for cancellation
        const abortController = new AbortController();
        const runId = uuidv4();
        activeRuns.set(runId, abortController);

        send('run-started', { runId });

        try {
          const result = await executeTest({
            code,
            targetUrl,
            settings,
            signal: abortController.signal,
            onStep: (step) => {
              send('run-step', { runId, step });
            },
          });

          // Save run to database
          const dbRunId = result.id || runId;
          const screenshotRelative = result.screenshot_path
            ? path.relative(artifactsDir, result.screenshot_path).replace(/\\/g, '/')
            : null;
          const videoRelative = result.video_path
            ? path.relative(artifactsDir, result.video_path).replace(/\\/g, '/')
            : null;

          if (testCaseId) {
            db.prepare(`
              INSERT INTO test_runs (id, test_case_id, status, duration_ms, error_message, screenshot_path, video_path, steps_json, completed_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
            `).run(
              dbRunId,
              testCaseId,
              result.status,
              result.duration_ms,
              result.error_message,
              screenshotRelative,
              videoRelative,
              JSON.stringify(result.steps)
            );
          }

          send('run-completed', {
            runId: dbRunId,
            status: result.status,
            duration_ms: result.duration_ms,
            error_message: result.error_message,
            screenshot_path: screenshotRelative ? `/artifacts/${screenshotRelative}` : null,
            video_path: videoRelative ? `/artifacts/${videoRelative}` : null,
            steps: result.steps,
          });

        } catch (err) {
          send('run-error', { runId, message: err.message });
        } finally {
          activeRuns.delete(runId);
        }
      }

      // Cancel a running test
      if (message.type === 'cancel-test') {
        const { runId } = message;
        const controller = activeRuns.get(runId);
        if (controller) {
          controller.abort();
          send('run-cancelled', { runId });
        }
      }

    } catch (err) {
      send('error', { message: 'Invalid message format' });
    }
  });

  ws.on('close', () => {
    console.log('[WS] Client disconnected');
  });

  send('connected', { message: 'Testron WebSocket ready' });
});

// Graceful shutdown
function shutdown() {
  console.log('\n[Server] Shutting down...');
  closeDb();
  server.close(() => {
    console.log('[Server] Closed');
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Start server
server.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════╗
  ║         TESTRON Server v1.0.0            ║
  ║                                          ║
  ║   API:  http://localhost:${PORT}            ║
  ║   WS:   ws://localhost:${PORT}/ws           ║
  ╚══════════════════════════════════════════╝
  `);
});

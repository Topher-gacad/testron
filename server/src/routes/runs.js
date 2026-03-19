/**
 * Test runs API routes.
 * List and retrieve test run history and results.
 * Actual test execution is handled via WebSocket in the runner service.
 */

import { Router } from 'express';
import { getDb } from '../db/schema.js';

const router = Router();

// GET /api/runs — List all test runs, optionally filtered by test_case_id
router.get('/', (req, res) => {
  try {
    const db = getDb();
    const { test_case_id, limit = 50 } = req.query;

    let query = `
      SELECT r.*, tc.name as test_name, tc.target_url
      FROM test_runs r
      JOIN test_cases tc ON r.test_case_id = tc.id
    `;
    const params = [];

    if (test_case_id) {
      query += ' WHERE r.test_case_id = ?';
      params.push(test_case_id);
    }

    query += ' ORDER BY r.started_at DESC LIMIT ?';
    params.push(Number(limit));

    const runs = db.prepare(query).all(...params);

    // Parse steps_json for each run
    const parsed = runs.map((run) => ({
      ...run,
      steps: JSON.parse(run.steps_json || '[]'),
    }));

    res.json(parsed);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// GET /api/runs/:id — Get a single test run with full details
router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const run = db.prepare(`
      SELECT r.*, tc.name as test_name, tc.target_url, tc.code as test_code
      FROM test_runs r
      JOIN test_cases tc ON r.test_case_id = tc.id
      WHERE r.id = ?
    `).get(req.params.id);

    if (!run) {
      return res.status(404).json({ error: true, message: 'Test run not found' });
    }

    res.json({
      ...run,
      steps: JSON.parse(run.steps_json || '[]'),
    });
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// DELETE /api/runs/:id — Delete a test run
router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM test_runs WHERE id = ?').run(req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: true, message: 'Test run not found' });
    }
    res.json({ success: true, message: 'Test run deleted' });
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

export default router;

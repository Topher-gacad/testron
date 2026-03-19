/**
 * Database schema and initialization for Testron.
 * Uses SQLite via better-sqlite3 for zero-config local storage.
 * Stores test cases, test suites, test runs, and application settings.
 */

import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', '..', 'testron.db');

let db;

export function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initializeSchema();
  }
  return db;
}

function initializeSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS test_suites (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      target_url TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS test_cases (
      id TEXT PRIMARY KEY,
      suite_id TEXT,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      code TEXT NOT NULL,
      target_url TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (suite_id) REFERENCES test_suites(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS test_runs (
      id TEXT PRIMARY KEY,
      test_case_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      duration_ms INTEGER DEFAULT 0,
      error_message TEXT,
      screenshot_path TEXT,
      video_path TEXT,
      steps_json TEXT DEFAULT '[]',
      started_at TEXT DEFAULT (datetime('now')),
      completed_at TEXT,
      FOREIGN KEY (test_case_id) REFERENCES test_cases(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Insert default settings if they don't exist
  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );

  const defaults = {
    ai_provider: 'none',
    ollama_host: 'http://localhost:11434',
    ollama_model: 'qwen2.5-coder:14b',
    claude_api_key: '',
    claude_model: 'claude-sonnet-4-20250514',
    browser_headless: 'true',
    screenshot_on_failure: 'true',
    video_recording: 'false',
    default_timeout: '30000',
  };

  for (const [key, value] of Object.entries(defaults)) {
    insertSetting.run(key, value);
  }
}

export function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

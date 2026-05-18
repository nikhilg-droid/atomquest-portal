import { createClient } from '@libsql/client';
import path from 'path';

const dbPath = path.join(process.cwd(), 'atomquest.db');

export const db = createClient({
  url: `file:${dbPath}`,
});

export async function initDB() {
  await db.executeMultiple(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('employee','manager','admin')),
      manager_id INTEGER,
      department TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cycles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phase TEXT NOT NULL CHECK(phase IN ('goal_setting','q1','q2','q3','q4','closed')),
      year INTEGER NOT NULL,
      is_active INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      thrust_area TEXT NOT NULL,
      uom_type TEXT NOT NULL CHECK(uom_type IN ('min','max','timeline','zero')),
      target_value REAL,
      target_date TEXT,
      weightage REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','approved','rejected','locked')),
      owner_id INTEGER NOT NULL,
      approver_id INTEGER,
      cycle_id INTEGER NOT NULL,
      is_shared INTEGER DEFAULT 0,
      shared_from_id INTEGER,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY(owner_id) REFERENCES users(id),
      FOREIGN KEY(cycle_id) REFERENCES cycles(id)
    );

    CREATE TABLE IF NOT EXISTS checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      goal_id INTEGER NOT NULL,
      quarter TEXT NOT NULL CHECK(quarter IN ('q1','q2','q3','q4')),
      actual_value REAL,
      actual_date TEXT,
      status TEXT NOT NULL DEFAULT 'not_started' CHECK(status IN ('not_started','on_track','completed','at_risk')),
      score REAL,
      manager_comment TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY(goal_id) REFERENCES goals(id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      goal_id INTEGER NOT NULL,
      changed_by INTEGER NOT NULL,
      field TEXT NOT NULL,
      old_value TEXT,
      new_value TEXT,
      changed_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY(goal_id) REFERENCES goals(id),
      FOREIGN KEY(changed_by) REFERENCES users(id)
    );
  `);
}

export async function isDBSeeded(): Promise<boolean> {
  try {
    const result = await db.execute('SELECT COUNT(*) as count FROM users');
    return (result.rows[0].count as number) > 0;
  } catch {
    return false;
  }
}

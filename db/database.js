/**
 * SQLite Database Module (Powered by sql.js WebAssembly Engine)
 * Provides persistent SQLite storage with synchronous statement execution.
 * Compatible with serverless environments (Vercel / AWS Lambda / /tmp storage).
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const initSqlJs = require('sql.js');

// In serverless environments like Vercel, write to OS tmp directory
const isServerless = !!(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NOW_REGION);
const DB_DIR = isServerless ? os.tmpdir() : path.join(__dirname, '..', 'data');

try {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
} catch (e) {
  console.warn('DB directory creation warning:', e.message);
}

const DB_PATH = path.join(DB_DIR, 'aquamonitor.db');

class DatabaseWrapper {
  constructor() {
    this.rawDb = null;
    this.initPromise = this._init();
  }

  async _init() {
    try {
      const SQL = await initSqlJs();
      if (fs.existsSync(DB_PATH)) {
        try {
          const fileBuffer = fs.readFileSync(DB_PATH);
          this.rawDb = new SQL.Database(fileBuffer);
        } catch (e) {
          this.rawDb = new SQL.Database();
        }
      } else {
        this.rawDb = new SQL.Database();
      }
      this._createTables();
    } catch (err) {
      console.error('Failed to initialize SQLite engine:', err);
    }
    return this;
  }

  async ready() {
    return this.initPromise;
  }

  save() {
    if (!this.rawDb) return;
    try {
      const data = this.rawDb.export();
      const buffer = Buffer.from(data);
      fs.writeFileSync(DB_PATH, buffer);
    } catch (err) {
      // In serverless environments, file write may be disabled or temporary
      // Log as warning rather than crashing the process
      console.warn('SQLite disk persistence note:', err.message);
    }
  }

  _createTables() {
    if (!this.rawDb) return;
    try {
      this.rawDb.run(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'operator',
          full_name TEXT,
          created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS water_samples (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          sample_id TEXT UNIQUE NOT NULL,
          location TEXT NOT NULL,
          ph REAL NOT NULL,
          tds REAL NOT NULL,
          temperature REAL NOT NULL,
          turbidity REAL NOT NULL,
          status TEXT NOT NULL,
          health_index INTEGER NOT NULL DEFAULT 90,
          sample_date TEXT NOT NULL,
          sample_time TEXT NOT NULL,
          notes TEXT,
          created_at TEXT DEFAULT (datetime('now')),
          updated_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS alerts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          sample_id TEXT NOT NULL,
          parameter TEXT NOT NULL,
          value REAL NOT NULL,
          threshold TEXT NOT NULL,
          severity TEXT NOT NULL,
          message TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'ACTIVE',
          resolved_at TEXT,
          resolved_by TEXT,
          created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS system_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT DEFAULT (datetime('now'))
        );
      `);
      this.save();
    } catch (err) {
      console.error('Error creating local SQLite tables:', err);
    }
  }

  exec(sql) {
    if (!this.rawDb) return;
    this.rawDb.run(sql);
    this.save();
  }

  prepare(sql) {
    const self = this;
    return {
      all(...params) {
        if (!self.rawDb) return [];
        const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
        const stmt = self.rawDb.prepare(sql);
        if (flatParams && flatParams.length > 0) {
          stmt.bind(flatParams);
        }
        const results = [];
        while (stmt.step()) {
          results.push(stmt.getAsObject());
        }
        stmt.free();
        return results;
      },

      get(...params) {
        if (!self.rawDb) return undefined;
        const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
        const stmt = self.rawDb.prepare(sql);
        if (flatParams && flatParams.length > 0) {
          stmt.bind(flatParams);
        }
        let result = undefined;
        if (stmt.step()) {
          result = stmt.getAsObject();
        }
        stmt.free();
        return result;
      },

      run(...params) {
        if (!self.rawDb) return { lastInsertRowid: 0, changes: 0 };
        const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
        const stmt = self.rawDb.prepare(sql);
        if (flatParams && flatParams.length > 0) {
          stmt.bind(flatParams);
        }
        stmt.step();
        stmt.free();
        
        let lastInsertRowid = 0;
        let changes = 0;
        try {
          const lastIdResult = self.rawDb.exec("SELECT last_insert_rowid() as id, changes() as changes");
          if (lastIdResult && lastIdResult[0] && lastIdResult[0].values && lastIdResult[0].values[0]) {
            lastInsertRowid = lastIdResult[0].values[0][0];
            changes = lastIdResult[0].values[0][1];
          }
        } catch (e) {}
        self.save();
        return { lastInsertRowid, changes };
      }
    };
  }

  transaction(callback) {
    return (...args) => {
      try {
        const result = callback(...args);
        this.save();
        return result;
      } catch (err) {
        console.error("Transaction error:", err);
        throw err;
      }
    };
  }
}

const dbInstance = new DatabaseWrapper();

module.exports = dbInstance;

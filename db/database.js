/**
 * SQLite Database Module (Powered by sql.js WebAssembly Engine)
 * Provides persistent SQLite storage with synchronous statement execution.
 */

const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

const DB_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

const DB_PATH = path.join(DB_DIR, 'aquamonitor.db');

class DatabaseWrapper {
  constructor() {
    this.rawDb = null;
    this.initPromise = this._init();
  }

  async _init() {
    const SQL = await initSqlJs();
    if (fs.existsSync(DB_PATH)) {
      const fileBuffer = fs.readFileSync(DB_PATH);
      this.rawDb = new SQL.Database(fileBuffer);
    } else {
      this.rawDb = new SQL.Database();
    }
    this._createTables();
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
      console.error('Error saving SQLite database to disk:', err);
    }
  }

  _createTables() {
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
  }

  exec(sql) {
    this.rawDb.run(sql);
    this.save();
  }

  prepare(sql) {
    const self = this;
    return {
      all(...params) {
        // Flatten params if passed as array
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
        const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
        const stmt = self.rawDb.prepare(sql);
        if (flatParams && flatParams.length > 0) {
          stmt.bind(flatParams);
        }
        stmt.step();
        stmt.free();
        
        const lastIdResult = self.rawDb.exec("SELECT last_insert_rowid() as id, changes() as changes");
        let lastInsertRowid = 0;
        let changes = 0;
        if (lastIdResult && lastIdResult[0] && lastIdResult[0].values && lastIdResult[0].values[0]) {
          lastInsertRowid = lastIdResult[0].values[0][0];
          changes = lastIdResult[0].values[0][1];
        }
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

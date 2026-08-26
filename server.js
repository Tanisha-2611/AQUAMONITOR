/**
 * AquaMonitor Server
 * Main application entry point & Vercel serverless handler
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db/database');
const seedDatabase = require('./db/seed');
const dbAdapter = require('./db/dbAdapter');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/samples', require('./routes/samples'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/alerts', require('./routes/alerts'));
app.use('/api/settings', require('./routes/settings'));

// Fallback to SPA index.html for unknown non-API routes
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next();
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error'
  });
});

// Standalone Server Startup (local execution)
if (require.main === module) {
  (async () => {
    try {
      if (!dbAdapter.isUsingSupabase()) {
        await db.ready();
        const count = db.prepare('SELECT COUNT(*) as c FROM water_samples').get();
        if (!count || count.c === 0) {
          console.log('Database empty, automatically seeding initial water quality data...');
          await seedDatabase();
        }
      }

      app.listen(PORT, () => {
        console.log(`🌊 AquaMonitor server running at http://localhost:${PORT}`);
        console.log(`📊 Active Engine: ${dbAdapter.getEngineName()}`);
      });
    } catch (err) {
      console.error('Failed to start AquaMonitor server:', err);
      process.exit(1);
    }
  })();
}

module.exports = app;

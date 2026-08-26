/**
 * Authentication Routes (Unified Database Adapter)
 */

const express = require('express');
const router = express.Router();
const dbAdapter = require('../db/dbAdapter');

// User Login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const user = await dbAdapter.getUserByUsername(username);
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    if (user.password_hash !== password) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const token = `aqm_token_${user.id}_${Date.now()}`;
    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        full_name: user.full_name
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error during authentication' });
  }
});

// Demo Quick Login
router.post('/demo', async (req, res) => {
  try {
    const role = req.body.role || 'admin';
    const user = await dbAdapter.getFirstUserByRole(role);
    
    if (!user) {
      return res.status(404).json({ error: 'Demo user record not found' });
    }

    const token = `aqm_token_${user.id}_${Date.now()}`;
    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        full_name: user.full_name
      }
    });
  } catch (err) {
    console.error('Demo login error:', err);
    res.status(500).json({ error: 'Demo login failed' });
  }
});

// Current User Info
router.get('/me', async (req, res) => {
  try {
    const user = await dbAdapter.getFirstUserByRole('admin');
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

module.exports = router;

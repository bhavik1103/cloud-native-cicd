'use strict';

const express = require('express');
const os = require('os');

const router = express.Router();

// Liveness probe — is the process alive?
router.get('/live', (req, res) => {
  res.status(200).json({ status: 'alive', timestamp: new Date().toISOString() });
});

// Readiness probe — is the app ready to serve traffic?
router.get('/ready', (req, res) => {
  // Add any dependency checks here (DB, cache, etc.)
  const ready = true; // Extend with real checks

  if (!ready) {
    return res.status(503).json({ status: 'not_ready', timestamp: new Date().toISOString() });
  }

  res.status(200).json({
    status: 'ready',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    hostname: os.hostname(),
    version: process.env.APP_VERSION || 'unknown',
  });
});

// Startup probe
router.get('/', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env.APP_VERSION || 'unknown',
    environment: process.env.NODE_ENV || 'development',
  });
});

module.exports = router;

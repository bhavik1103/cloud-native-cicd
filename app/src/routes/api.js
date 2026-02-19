'use strict';

const express = require('express');
const { body, param, validationResult } = require('express-validator');

const router = express.Router();

// In-memory store (replace with a real DB in production)
const items = new Map();
let nextId = 1;

// Validation middleware
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ errors: errors.array() });
  }
  next();
};

// GET /api/v1/items
router.get('/items', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = Math.min(parseInt(req.query.limit) || 10, 100);
  const allItems = Array.from(items.values());
  const start = (page - 1) * limit;
  const data = allItems.slice(start, start + limit);

  res.json({
    data,
    meta: { page, limit, total: allItems.length, pages: Math.ceil(allItems.length / limit) },
  });
});

// GET /api/v1/items/:id
router.get(
  '/items/:id',
  [param('id').isInt({ min: 1 }).withMessage('ID must be a positive integer')],
  validate,
  (req, res) => {
    const item = items.get(parseInt(req.params.id));
    if (!item) return res.status(404).json({ error: 'Item not found' });
    res.json({ data: item });
  }
);

// POST /api/v1/items
router.post(
  '/items',
  [
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
    body('description').optional().trim().isLength({ max: 500 }),
  ],
  validate,
  (req, res) => {
    const { name, description } = req.body;
    const item = { id: nextId++, name, description: description || null, createdAt: new Date().toISOString() };
    items.set(item.id, item);
    res.status(201).json({ data: item });
  }
);

// PUT /api/v1/items/:id
router.put(
  '/items/:id',
  [
    param('id').isInt({ min: 1 }),
    body('name').optional().trim().notEmpty().isLength({ max: 100 }),
    body('description').optional().trim().isLength({ max: 500 }),
  ],
  validate,
  (req, res) => {
    const id = parseInt(req.params.id);
    const item = items.get(id);
    if (!item) return res.status(404).json({ error: 'Item not found' });

    const updated = { ...item, ...req.body, id, updatedAt: new Date().toISOString() };
    items.set(id, updated);
    res.json({ data: updated });
  }
);

// DELETE /api/v1/items/:id
router.delete(
  '/items/:id',
  [param('id').isInt({ min: 1 })],
  validate,
  (req, res) => {
    const id = parseInt(req.params.id);
    if (!items.has(id)) return res.status(404).json({ error: 'Item not found' });
    items.delete(id);
    res.status(204).send();
  }
);

module.exports = router;

const express = require('express');
const {
  getBooks,
  createBook,
  deleteBook,
  getCategories,
  createCategory,
  deleteCategory,
  getIssues,
  createIssue,
  returnIssue,
  renewIssue,
  deleteIssue,
  markCondition,
  createIncident,
  getFines,
  collectFine,
  waiveFine,
  getAnalytics,
} = require('../controllers/libraryController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// Catalog management
router.get('/books', getBooks);
router.post('/books', protect, createBook);
router.delete('/books/:id', protect, deleteBook);

// Category classification
router.get('/categories', getCategories);
router.post('/categories', protect, createCategory);
router.delete('/categories/:id', protect, deleteCategory);

// Issue, return & circulation desk
router.get('/issues', protect, getIssues);
router.post('/issues', protect, createIssue);
router.put('/issues/:id/return', protect, returnIssue);
router.put('/issues/:id/renew', protect, renewIssue);
router.delete('/issues/:id', protect, deleteIssue);

// Lost & damaged reporting
router.put('/issues/:id/mark-condition', protect, markCondition);
router.post('/incidents', protect, createIncident);

// Fine management
router.get('/fines', protect, getFines);
router.put('/fines/:id/collect', protect, collectFine);
router.put('/fines/:id/waive', protect, waiveFine);

// Reports & analytics
router.get('/analytics', protect, getAnalytics);

module.exports = router;

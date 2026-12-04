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
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
const LIBRARIAN_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'LIBRARIAN'];

// Catalog management
router.get('/books', getBooks);
router.post('/books', protect, authorize(...LIBRARIAN_ROLES), createBook);
router.delete('/books/:id', protect, authorize(...LIBRARIAN_ROLES), deleteBook);

// Category classification
router.get('/categories', getCategories);
router.post('/categories', protect, authorize(...LIBRARIAN_ROLES), createCategory);
router.delete('/categories/:id', protect, authorize(...LIBRARIAN_ROLES), deleteCategory);

// Issue, return & circulation desk
router.get('/issues', protect, getIssues);
router.post('/issues', protect, authorize(...LIBRARIAN_ROLES), createIssue);
router.put('/issues/:id/return', protect, authorize(...LIBRARIAN_ROLES), returnIssue);
router.put('/issues/:id/renew', protect, authorize(...LIBRARIAN_ROLES), renewIssue);
router.delete('/issues/:id', protect, authorize(...LIBRARIAN_ROLES), deleteIssue);

// Lost & damaged reporting
router.put('/issues/:id/mark-condition', protect, authorize(...LIBRARIAN_ROLES), markCondition);
router.post('/incidents', protect, authorize(...LIBRARIAN_ROLES), createIncident);

// Fine management
router.get('/fines', protect, getFines);
router.put('/fines/:id/collect', protect, authorize(...LIBRARIAN_ROLES), collectFine);
router.put('/fines/:id/waive', protect, authorize(...LIBRARIAN_ROLES), waiveFine);

// Reports & analytics
router.get('/analytics', protect, getAnalytics);

module.exports = router;

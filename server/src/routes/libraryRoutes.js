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
const { requireFeature } = require('../middleware/featureMiddleware');

const router = express.Router();
const LIBRARIAN_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'LIBRARIAN'];
router.use(protect, requireFeature('LIBRARY'));

// Catalog management
router.get('/books', getBooks);
router.post('/books', authorize(...LIBRARIAN_ROLES), createBook);
router.delete('/books/:id', authorize(...LIBRARIAN_ROLES), deleteBook);

// Category classification
router.get('/categories', getCategories);
router.post('/categories', authorize(...LIBRARIAN_ROLES), createCategory);
router.delete('/categories/:id', authorize(...LIBRARIAN_ROLES), deleteCategory);

// Issue, return & circulation desk
router.get('/issues', getIssues);
router.post('/issues', authorize(...LIBRARIAN_ROLES), createIssue);
router.put('/issues/:id/return', authorize(...LIBRARIAN_ROLES), returnIssue);
router.put('/issues/:id/renew', authorize(...LIBRARIAN_ROLES), renewIssue);
router.delete('/issues/:id', authorize(...LIBRARIAN_ROLES), deleteIssue);

// Lost & damaged reporting
router.put('/issues/:id/mark-condition', authorize(...LIBRARIAN_ROLES), markCondition);
router.post('/incidents', authorize(...LIBRARIAN_ROLES), createIncident);

// Fine management
router.get('/fines', authorize(...LIBRARIAN_ROLES), getFines);
router.put('/fines/:id/collect', authorize(...LIBRARIAN_ROLES), collectFine);
router.put('/fines/:id/waive', authorize(...LIBRARIAN_ROLES), waiveFine);

// Reports & analytics
router.get('/analytics', authorize(...LIBRARIAN_ROLES), getAnalytics);

module.exports = router;

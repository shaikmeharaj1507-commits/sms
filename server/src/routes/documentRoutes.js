const express = require('express');
const router = express.Router();
const documentController = require('../controllers/documentController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/', protect, authorize('INSTITUTION_ADMIN', 'PRINCIPAL'), documentController.getDocuments);
router.post('/', protect, authorize('INSTITUTION_ADMIN', 'PRINCIPAL'), documentController.createDocument);
router.delete('/:id', protect, authorize('INSTITUTION_ADMIN', 'PRINCIPAL'), documentController.deleteDocument);

module.exports = router;

const express = require('express');
const router = express.Router();
const documentController = require('../controllers/documentController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');

router.use(protect, requireFeature('DOCUMENTS_VAULT'));
router.get('/', authorize('INSTITUTION_ADMIN', 'PRINCIPAL'), documentController.getDocuments);
router.post('/', authorize('INSTITUTION_ADMIN', 'PRINCIPAL'), documentController.createDocument);
router.delete('/:id', authorize('INSTITUTION_ADMIN', 'PRINCIPAL'), documentController.deleteDocument);

module.exports = router;

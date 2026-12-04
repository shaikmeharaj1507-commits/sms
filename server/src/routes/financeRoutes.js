const express = require('express');
const router = express.Router();
const financeController = require('../controllers/financeController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/featureMiddleware');

const FINANCE_ROLES = ['INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT'];

router.use(protect);

// 1. Dashboard & Student Invoices
router.get('/dashboard', authorize(...FINANCE_ROLES), financeController.getDashboardStats);
router.get('/my-invoices', financeController.getMyInvoices);

// 2. Student Fee Management
router.get('/student-fees', authorize(...FINANCE_ROLES), financeController.getStudentFees);
router.post('/student-fees/assign', authorize(...FINANCE_ROLES), financeController.assignFeePlan);

// 3. Fee Structure
router.get('/fee-structures', financeController.getFeeStructures);
router.post('/fee-structures', authorize(...FINANCE_ROLES), financeController.createFeeStructure);
router.delete('/fee-structures/:id', authorize(...FINANCE_ROLES), financeController.deleteFeeStructure);

// 4. Fee Collection & Payments
router.post('/collect', authorize(...FINANCE_ROLES), financeController.collectPayment);

// 5. Fee Receipts
router.get('/receipts', authorize(...FINANCE_ROLES), financeController.getReceipts);

// 6. Pending & Due Fees
router.get('/dues', authorize(...FINANCE_ROLES), financeController.getPendingDues);
router.post('/dues/remind', authorize(...FINANCE_ROLES), financeController.sendDueReminder);

// 7. Discounts & Scholarships (Growth / Enterprise or unlocked)
router.get('/scholarships', requireFeature('FINANCE_ADVANCED'), authorize(...FINANCE_ROLES, 'STUDENT', 'PARENT'), financeController.getScholarships);
router.post('/scholarships', requireFeature('FINANCE_ADVANCED'), authorize(...FINANCE_ROLES), financeController.createScholarship);
router.post('/scholarships/grant', requireFeature('FINANCE_ADVANCED'), authorize(...FINANCE_ROLES), financeController.grantScholarship);

// 8. Expenses (Growth / Enterprise or unlocked)
router.get('/expenses', requireFeature('FINANCE_ADVANCED'), authorize(...FINANCE_ROLES), financeController.getExpenses);
router.post('/expenses', requireFeature('FINANCE_ADVANCED'), authorize(...FINANCE_ROLES), financeController.createExpense);
router.put('/expenses/:id/approve', requireFeature('FINANCE_ADVANCED'), authorize(...FINANCE_ROLES), financeController.approveExpense);

// 9. Refund Management
router.get('/refunds', authorize(...FINANCE_ROLES, 'STUDENT', 'PARENT'), financeController.getRefunds);
router.post('/refunds', authorize(...FINANCE_ROLES, 'STUDENT', 'PARENT'), financeController.createRefundRequest);
router.put('/refunds/:id/process', authorize(...FINANCE_ROLES), financeController.processRefund);

// 10. Financial Reports (Growth / Enterprise or unlocked)
router.get('/reports', requireFeature('FINANCE_ADVANCED'), authorize(...FINANCE_ROLES), financeController.getFinancialReports);

// 11. Transactions & Audit History (Growth / Enterprise or unlocked)
router.get('/transactions', requireFeature('FINANCE_ADVANCED'), authorize(...FINANCE_ROLES), financeController.getTransactionsAudit);
router.post('/transactions/void', requireFeature('FINANCE_ADVANCED'), authorize(...FINANCE_ROLES), financeController.voidTransaction);

// 12. Notifications
router.get('/notifications', authorize(...FINANCE_ROLES), financeController.getNotifications);
router.post('/notifications', authorize(...FINANCE_ROLES), financeController.sendFinanceNotification);

module.exports = router;

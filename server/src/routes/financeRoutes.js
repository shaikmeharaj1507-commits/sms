const express = require('express');
const router = express.Router();
const financeController = require('../controllers/financeController');
const { protect } = require('../middleware/authMiddleware');

// 1. Dashboard
router.get('/dashboard', financeController.getDashboardStats);
router.get('/my-invoices', protect, financeController.getMyInvoices);

// 2. Student Fee Management
router.get('/student-fees', financeController.getStudentFees);
router.post('/student-fees/assign', financeController.assignFeePlan);

// 3. Fee Structure
router.get('/fee-structures', financeController.getFeeStructures);
router.post('/fee-structures', financeController.createFeeStructure);
router.delete('/fee-structures/:id', financeController.deleteFeeStructure);

// 4. Fee Collection & Payments
router.post('/collect', financeController.collectPayment);

// 5. Fee Receipts
router.get('/receipts', financeController.getReceipts);

// 6. Pending & Due Fees
router.get('/dues', financeController.getPendingDues);
router.post('/dues/remind', financeController.sendDueReminder);

// 7. Discounts & Scholarships
router.get('/scholarships', financeController.getScholarships);
router.post('/scholarships', financeController.createScholarship);
router.post('/scholarships/grant', financeController.grantScholarship);

// 8. Expenses
router.get('/expenses', financeController.getExpenses);
router.post('/expenses', financeController.createExpense);
router.put('/expenses/:id/approve', financeController.approveExpense);

// 9. Refund Management
router.get('/refunds', financeController.getRefunds);
router.post('/refunds', financeController.createRefundRequest);
router.put('/refunds/:id/process', financeController.processRefund);

// 10. Financial Reports
router.get('/reports', financeController.getFinancialReports);

// 11. Transactions & Audit History
router.get('/transactions', financeController.getTransactionsAudit);
router.post('/transactions/void', financeController.voidTransaction);

// 12. Notifications
router.get('/notifications', financeController.getNotifications);
router.post('/notifications', financeController.sendFinanceNotification);

module.exports = router;

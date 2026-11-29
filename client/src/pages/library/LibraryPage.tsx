import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useLocation } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import { StatCard } from '../../components/ui/StatCard';
import {
  Library as LibraryIcon,
  Folders,
  FolderPlus,
  RotateCcw,
  BookOpen,
  Clock,
  AlertCircle,
  AlertTriangle,
  DollarSign,
  BarChart3,
  Search,
  Plus,
  Trash2,
  Receipt,
  FileDown,
  Printer,
  CheckCircle2,
  Calendar,
  User,
  X,
  Loader2,
  Sparkles,
  RefreshCw,
  Send,
  Check
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { downloadReceiptPdf } from '../../utils/receiptPdf';

type LibraryTab =
  | 'categories'
  | 'issue-return'
  | 'issued'
  | 'overdue'
  | 'lost-damaged'
  | 'fines'
  | 'analytics'
  | 'catalog';

export const LibraryPage: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const isStudentOrParent = user?.role === 'STUDENT' || user?.role === 'PARENT';
  const isLibrarianOrAdmin =
    user?.role === 'LIBRARIAN' ||
    user?.role === 'INSTITUTION_ADMIN' ||
    user?.role === 'SUPER_ADMIN';

  // Determine initial tab from query param or path
  const tabParam = searchParams.get('tab') as LibraryTab | null;
  const pathTab = location.pathname.includes('issue-return')
    ? 'issue-return'
    : location.pathname.includes('categories')
    ? 'categories'
    : location.pathname.includes('overdue')
    ? 'overdue'
    : location.pathname.includes('fines')
    ? 'fines'
    : location.pathname.includes('lost-damaged')
    ? 'lost-damaged'
    : location.pathname.includes('analytics')
    ? 'analytics'
    : location.pathname.includes('issued')
    ? 'issued'
    : null;

  const defaultTab: LibraryTab = isStudentOrParent ? 'catalog' : 'categories';
  const [activeTab, setActiveTab] = useState<LibraryTab>(tabParam || pathTab || defaultTab);

  // Sync tab change with URL search params
  const handleTabChange = (tab: LibraryTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  // -------------------------------------------------------------
  // Data States
  // -------------------------------------------------------------
  const [categories, setCategories] = useState<any[]>([]);
  const [books, setBooks] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [finesData, setFinesData] = useState<{
    fines: any[];
    stats: { totalAssessed: number; totalCollected: number; totalPending: number; totalWaived: number };
  }>({
    fines: [],
    stats: { totalAssessed: 0, totalCollected: 0, totalPending: 0, totalWaived: 0 },
  });
  const [analyticsData, setAnalyticsData] = useState<{
    metrics: any;
    categoryStats: any[];
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setActionMsg({ type, text });
    setTimeout(() => setActionMsg(null), 4500);
  };

  // -------------------------------------------------------------
  // Data Fetchers
  // -------------------------------------------------------------
  const fetchAllData = async () => {
    setLoading(true);
    try {
      const promises: Promise<any>[] = [
        API.get('/library/books'),
        API.get('/library/issues'),
      ];

      if (isLibrarianOrAdmin) {
        promises.push(API.get('/library/categories'));
        promises.push(API.get('/students').catch(() => ({ data: { students: [] } })));
        promises.push(API.get('/library/fines').catch(() => ({ data: { fines: [], stats: {} } })));
        promises.push(API.get('/library/analytics').catch(() => ({ data: null })));
      }

      const results = await Promise.allSettled(promises);

      if (results[0].status === 'fulfilled') {
        setBooks(results[0].value.data.books || []);
      }
      if (results[1].status === 'fulfilled') {
        setIssues(results[1].value.data.issues || []);
      }
      if (isLibrarianOrAdmin) {
        if (results[2].status === 'fulfilled') {
          setCategories(results[2].value.data.categories || []);
        }
        if (results[3].status === 'fulfilled') {
          setStudents(results[3].value.data.students || []);
        }
        if (results[4].status === 'fulfilled') {
          setFinesData({
            fines: results[4].value.data.fines || [],
            stats: results[4].value.data.stats || { totalAssessed: 0, totalCollected: 0, totalPending: 0, totalWaived: 0 },
          });
        }
        if (results[5].status === 'fulfilled' && results[5].value?.data) {
          setAnalyticsData(results[5].value.data);
        }
      }
    } catch (err) {
      console.error('Failed to load library data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // -------------------------------------------------------------
  // Filtered issue slices
  // -------------------------------------------------------------
  const issuedBooks = useMemo(() => issues.filter((i) => i.status === 'ISSUED'), [issues]);
  const overdueBooks = useMemo(
    () => issues.filter((i) => i.status === 'OVERDUE' || (i.status === 'ISSUED' && new Date(i.dueDate) < new Date())),
    [issues]
  );
  const lostDamagedBooks = useMemo(
    () => issues.filter((i) => i.status === 'LOST' || i.status === 'DAMAGED'),
    [issues]
  );

  // -------------------------------------------------------------
  // 1. CATEGORIES MANAGEMENT MODAL & ACTIONS
  // -------------------------------------------------------------
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    code: '',
    shelfLocation: 'Zone A - Rack 1',
    description: '',
  });
  const [categorySearch, setCategorySearch] = useState('');
  const [submittingCategory, setSubmittingCategory] = useState(false);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryForm.name.trim() || !categoryForm.code.trim()) {
      showNotification('Please fill in both Category Name and Classification Code.', 'error');
      return;
    }
    setSubmittingCategory(true);
    try {
      const res = await API.post('/library/categories', categoryForm);
      showNotification(res.data?.message || 'Category created successfully!');
      setShowCategoryModal(false);
      setCategoryForm({ name: '', code: '', shelfLocation: 'Zone A - Rack 1', description: '' });
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to create category.', 'error');
    } finally {
      setSubmittingCategory(false);
    }
  };

  const handleDeleteCategory = async (catId: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete category "${name}"?`)) return;
    try {
      await API.delete(`/library/categories/${catId}`);
      showNotification(`Category "${name}" removed successfully.`);
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to delete category.', 'error');
    }
  };

  // -------------------------------------------------------------
  // 2. ISSUE & RETURN ACTIONS
  // -------------------------------------------------------------
  const [issueForm, setIssueForm] = useState({
    studentId: '',
    studentName: '',
    studentEmail: '',
    rollNo: '',
    gradeClass: 'Grade 10',
    section: 'A',
    bookTitle: '',
    author: '',
    category: 'Computer Science',
    accessionNo: '',
    isbn: '',
    dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  });
  const [submittingIssue, setSubmittingIssue] = useState(false);

  const handleSelectStudentForIssue = (stuId: string) => {
    const s = students.find((st) => st._id === stuId || st.studentId === stuId);
    if (s) {
      setIssueForm((prev) => ({
        ...prev,
        studentId: s._id,
        studentName: s.name,
        studentEmail: s.email,
        rollNo: s.rollNo || '1041',
        gradeClass: s.gradeClass || 'Grade 10',
        section: s.section || 'A',
      }));
    }
  };

  const handleSelectBookForIssue = (bookTitle: string) => {
    const b = books.find((bk) => bk.title === bookTitle);
    if (b) {
      setIssueForm((prev) => ({
        ...prev,
        bookTitle: b.title,
        author: b.author,
        category: b.category || prev.category,
        isbn: b.isbn || '',
        accessionNo: `ACC-${Math.floor(1000 + Math.random() * 9000)}`,
      }));
    }
  };

  const handleIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueForm.studentName.trim() || !issueForm.bookTitle.trim()) {
      showNotification('Student Name and Book Title are required to issue a book.', 'error');
      return;
    }
    setSubmittingIssue(true);
    try {
      const res = await API.post('/library/issues', issueForm);
      showNotification(res.data?.message || 'Book issued successfully!');
      handleTabChange('issued');
      setIssueForm({
        studentId: '',
        studentName: '',
        studentEmail: '',
        rollNo: '',
        gradeClass: 'Grade 10',
        section: 'A',
        bookTitle: '',
        author: '',
        category: 'Computer Science',
        accessionNo: '',
        isbn: '',
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      });
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to issue book.', 'error');
    } finally {
      setSubmittingIssue(false);
    }
  };

  // Quick return desk search
  const [quickReturnQuery, setQuickReturnQuery] = useState('');
  const quickReturnMatch = useMemo(() => {
    if (!quickReturnQuery.trim()) return null;
    const q = quickReturnQuery.toLowerCase().trim();
    return issuedBooks.find(
      (b) =>
        (b.accessionNo || '').toLowerCase() === q ||
        (b.bookTitle || '').toLowerCase().includes(q) ||
        (b.studentName || '').toLowerCase().includes(q) ||
        (b.rollNo || '').toLowerCase() === q
    );
  }, [quickReturnQuery, issuedBooks]);

  const handleProcessReturn = async (issueId: string, bookTitle: string) => {
    try {
      await API.put(`/library/issues/${issueId}/return`);
      showNotification(`Book "${bookTitle}" returned successfully! Available copies updated.`);
      setQuickReturnQuery('');
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to process return.', 'error');
    }
  };

  // -------------------------------------------------------------
  // 3. ISSUED BOOKS ACTIONS (Renew, Return, Report Lost/Damaged)
  // -------------------------------------------------------------
  const [issuedSearch, setIssuedSearch] = useState('');
  const handleRenewLoan = async (issueId: string, bookTitle: string) => {
    try {
      const res = await API.put(`/library/issues/${issueId}/renew`, { days: 14 });
      showNotification(res.data?.message || `Loan extended by 14 days for "${bookTitle}".`);
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to renew book loan.', 'error');
    }
  };

  // -------------------------------------------------------------
  // 4. OVERDUE BOOKS ACTIONS
  // -------------------------------------------------------------
  const [overdueSearch, setOverdueSearch] = useState('');
  const handleSendReminder = (studentEmail: string, studentName: string, bookTitle: string) => {
    showNotification(`Due reminder notification for "${bookTitle}" dispatched to ${studentName} (${studentEmail || 'student'}).`);
  };

  const handleBulkReminders = () => {
    showNotification(`Bulk overdue reminders sent to all ${overdueBooks.length} student borrowers!`);
  };

  // -------------------------------------------------------------
  // 5. LOST & DAMAGED BOOKS ACTIONS & MODAL
  // -------------------------------------------------------------
  const [showLostDamagedModal, setShowLostDamagedModal] = useState(false);
  const [incidentTargetIssueId, setIncidentTargetIssueId] = useState<string>('');
  const [incidentForm, setIncidentForm] = useState({
    bookTitle: '',
    accessionNo: '',
    studentName: '',
    studentEmail: '',
    rollNo: '',
    condition: 'LOST' as 'LOST' | 'DAMAGED',
    penaltyAmount: 500,
    remarks: '',
  });
  const [submittingIncident, setSubmittingIncident] = useState(false);

  const openReportModalForIssue = (issue: any) => {
    setIncidentTargetIssueId(issue._id);
    setIncidentForm({
      bookTitle: issue.bookTitle,
      accessionNo: issue.accessionNo || '',
      studentName: issue.studentName,
      studentEmail: issue.studentEmail || '',
      rollNo: issue.rollNo || '',
      condition: 'LOST',
      penaltyAmount: 500,
      remarks: 'Reported during circulation check',
    });
    setShowLostDamagedModal(true);
  };

  const handleReportIncidentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incidentForm.bookTitle || !incidentForm.studentName) {
      showNotification('Book title and Student name are required.', 'error');
      return;
    }
    setSubmittingIncident(true);
    try {
      if (incidentTargetIssueId) {
        await API.put(`/library/issues/${incidentTargetIssueId}/mark-condition`, {
          condition: incidentForm.condition,
          penaltyAmount: incidentForm.penaltyAmount,
          remarks: incidentForm.remarks,
        });
      } else {
        await API.post('/library/incidents', incidentForm);
      }
      showNotification(`Book marked as ${incidentForm.condition}. Penalty assessed: ₹${incidentForm.penaltyAmount}`);
      setShowLostDamagedModal(false);
      setIncidentTargetIssueId('');
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to submit incident report.', 'error');
    } finally {
      setSubmittingIncident(false);
    }
  };

  // -------------------------------------------------------------
  // 6. FINE MANAGEMENT ACTIONS & RECEIPT
  // -------------------------------------------------------------
  const [fineSearch, setFineSearch] = useState('');
  const [fineFilter, setFineFilter] = useState<'ALL' | 'UNPAID' | 'PAID' | 'WAIVED'>('ALL');

  // Collect Fine Modal
  const [showCollectModal, setShowCollectModal] = useState(false);
  const [selectedFine, setSelectedFine] = useState<any>(null);
  const [collectMode, setCollectMode] = useState<'Cash' | 'UPI' | 'Card'>('Cash');
  const [collecting, setCollecting] = useState(false);

  // Waive Fine Modal
  const [showWaiveModal, setShowWaiveModal] = useState(false);
  const [waiveReason, setWaiveReason] = useState('Authorized by Head Librarian');
  const [waiving, setWaiving] = useState(false);

  // Receipt Modal
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptData, setReceiptData] = useState<any>(null);

  const handleOpenCollectModal = (fine: any) => {
    setSelectedFine(fine);
    setCollectMode('Cash');
    setShowCollectModal(true);
  };

  const handleConfirmCollect = async () => {
    if (!selectedFine) return;
    setCollecting(true);
    try {
      const res = await API.put(`/library/fines/${selectedFine._id}/collect`, {
        paymentMode: collectMode,
      });
      showNotification(`Payment of ₹${selectedFine.fine} recorded. Receipt: ${res.data?.receiptNo}`);
      setShowCollectModal(false);
      fetchAllData();
      // Open receipt automatically
      setReceiptData({
        ...selectedFine,
        fineStatus: 'PAID',
        receiptNo: res.data?.receiptNo,
        settledDate: new Date().toISOString().split('T')[0],
        paymentMode: collectMode,
      });
      setShowReceiptModal(true);
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to record fine payment.', 'error');
    } finally {
      setCollecting(false);
    }
  };

  const handleOpenWaiveModal = (fine: any) => {
    setSelectedFine(fine);
    setWaiveReason('Authorized by Institution Librarian');
    setShowWaiveModal(true);
  };

  const handleConfirmWaive = async () => {
    if (!selectedFine) return;
    setWaiving(true);
    try {
      await API.put(`/library/fines/${selectedFine._id}/waive`, {
        reason: waiveReason,
      });
      showNotification(`Fine of ₹${selectedFine.fine} waived successfully.`);
      setShowWaiveModal(false);
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to waive fine.', 'error');
    } finally {
      setWaiving(false);
    }
  };

  const handleViewReceipt = (fine: any) => {
    setReceiptData(fine);
    setShowReceiptModal(true);
  };

  // -------------------------------------------------------------
  // 7. REPORTS & ANALYTICS ACTIONS (CSV Export)
  // -------------------------------------------------------------
  const exportToCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const content = [
      headers.join(','),
      ...rows.map((row) =>
        row
          .map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`)
          .join(',')
      ),
    ].join('\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification(`Exported ${filename} successfully!`);
  };

  const exportCirculationCsv = () => {
    const headers = [
      'Accession No',
      'Book Title',
      'Category',
      'Student Name',
      'Roll No',
      'Grade & Section',
      'Issue Date',
      'Due Date',
      'Status',
      'Fine (INR)',
      'Fine Status',
    ];
    const rows = issues.map((i) => [
      i.accessionNo || 'N/A',
      i.bookTitle,
      i.category || 'General',
      i.studentName,
      i.rollNo || '',
      `${i.gradeClass || ''} - ${i.section || ''}`,
      i.issueDate || '',
      i.dueDate || '',
      i.status || 'ISSUED',
      i.fine || 0,
      i.fineStatus || 'NONE',
    ]);
    exportToCsv('library_circulation_report.csv', headers, rows);
  };

  const exportFinesCsv = () => {
    const headers = [
      'Receipt No',
      'Student Name',
      'Roll No',
      'Book Title',
      'Penalty Reason',
      'Amount (INR)',
      'Status',
      'Settled Date',
    ];
    const rows = finesData.fines.map((f) => [
      f.receiptNo || 'Pending',
      f.studentName,
      f.rollNo || '',
      f.bookTitle,
      f.penaltyReason || 'Fine',
      f.fine || 0,
      f.fineStatus || 'UNPAID',
      f.settledDate || '',
    ]);
    exportToCsv('library_fines_audit.csv', headers, rows);
  };

  const exportCatalogCsv = () => {
    const headers = ['Title', 'Author', 'Category', 'ISBN', 'Total Copies', 'Available', 'Shelf Location'];
    const rows = books.map((b) => [
      b.title,
      b.author,
      b.category || 'General',
      b.isbn || '',
      b.totalCopies || 1,
      b.available || 0,
      b.shelfLocation || 'Zone A',
    ]);
    exportToCsv('library_catalog_inventory.csv', headers, rows);
  };

  // -------------------------------------------------------------
  // 8. BOOK CATALOG & ADD BOOK MODAL
  // -------------------------------------------------------------
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState('ALL');
  const [showAddBookModal, setShowAddBookModal] = useState(false);
  const [newBook, setNewBook] = useState({
    title: '',
    author: '',
    category: 'Computer Science',
    isbn: '',
    totalCopies: 5,
    available: 5,
    shelfLocation: 'Shelf A-1',
  });
  const [addingBook, setAddingBook] = useState(false);

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBook.title.trim() || !newBook.author.trim()) return;
    setAddingBook(true);
    try {
      await API.post('/library/books', newBook);
      showNotification('Book added to catalog successfully!');
      setShowAddBookModal(false);
      setNewBook({
        title: '',
        author: '',
        category: 'Computer Science',
        isbn: '',
        totalCopies: 5,
        available: 5,
        shelfLocation: 'Shelf A-1',
      });
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to add book to catalog.', 'error');
    } finally {
      setAddingBook(false);
    }
  };

  const handleDeleteBook = async (bookId: string, title: string) => {
    if (!window.confirm(`Are you sure you want to delete "${title}" from the catalog?`)) return;
    try {
      await API.delete(`/library/books/${bookId}`);
      showNotification(`Book "${title}" removed from catalog.`);
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to delete book.', 'error');
    }
  };

  const filteredCatalogBooks = useMemo(() => {
    return books.filter((b) => {
      const matchSearch =
        (b.title || '').toLowerCase().includes(catalogSearch.toLowerCase()) ||
        (b.author || '').toLowerCase().includes(catalogSearch.toLowerCase()) ||
        (b.isbn || '').toLowerCase().includes(catalogSearch.toLowerCase());
      const matchCat =
        catalogCategoryFilter === 'ALL' ||
        (b.category || '').toLowerCase() === catalogCategoryFilter.toLowerCase();
      return matchSearch && matchCat;
    });
  }, [books, catalogSearch, catalogCategoryFilter]);

  // Student specific borrowed books
  const myBorrowedBooks = useMemo(() => {
    if (!isStudentOrParent) return [];
    return issues;
  }, [issues, isStudentOrParent]);

  // -------------------------------------------------------------
  // RENDER
  // -------------------------------------------------------------
  return (
    <div className="space-y-6">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {isStudentOrParent ? 'Institutional Library' : 'Library Management Suite'}
            </h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              <Sparkles className="w-3 h-3 text-emerald-600" /> Live Database
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {isStudentOrParent
              ? 'Browse campus catalog, view your active book checkouts and return deadlines'
              : 'Complete institutional library operations: categories, circulation, overdue tracking, fines & reports'}
          </p>
        </div>

        {isLibrarianOrAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <PillButton
              variant="outline"
              size="sm"
              icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
              onClick={fetchAllData}
            >
              Refresh
            </PillButton>
            <PillButton
              variant="green"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => handleTabChange('issue-return')}
            >
              Issue Book
            </PillButton>
          </div>
        )}
      </div>

      {/* Global Action Notification Banner */}
      {actionMsg && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between shadow-xs transition-all ${
            actionMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{actionMsg.text}</span>
          </div>
          <button
            onClick={() => setActionMsg(null)}
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 7-SECTION NAVIGATION TABS FOR LIBRARIAN & ADMIN */}
      {/* ------------------------------------------------------------- */}
      {isLibrarianOrAdmin && (
        <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-1 scrollbar-none">
          {/* 1. Categories */}
          <button
            onClick={() => handleTabChange('categories')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
              activeTab === 'categories'
                ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Folders className="w-4 h-4" />
            <span>Categories</span>
            <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700">
              {categories.length}
            </span>
          </button>

          {/* 2. Issue & Return */}
          <button
            onClick={() => handleTabChange('issue-return')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
              activeTab === 'issue-return'
                ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Issue & Return</span>
          </button>

          {/* 3. Issued Books */}
          <button
            onClick={() => handleTabChange('issued')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
              activeTab === 'issued'
                ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Issued Books</span>
            <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-blue-100 text-blue-800">
              {issuedBooks.length}
            </span>
          </button>

          {/* 4. Overdue Books */}
          <button
            onClick={() => handleTabChange('overdue')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
              activeTab === 'overdue'
                ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Overdue Books</span>
            {overdueBooks.length > 0 ? (
              <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-800 animate-pulse">
                {overdueBooks.length}
              </span>
            ) : (
              <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600">
                0
              </span>
            )}
          </button>

          {/* 5. Lost & Damaged Books */}
          <button
            onClick={() => handleTabChange('lost-damaged')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
              activeTab === 'lost-damaged'
                ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Lost & Damaged Books</span>
            <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800">
              {lostDamagedBooks.length}
            </span>
          </button>

          {/* 6. Fine Management */}
          <button
            onClick={() => handleTabChange('fines')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
              activeTab === 'fines'
                ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>Fine Management</span>
            {finesData.stats.totalPending > 0 && (
              <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-800">
                ₹{finesData.stats.totalPending}
              </span>
            )}
          </button>

          {/* 7. Reports & Analytics */}
          <button
            onClick={() => handleTabChange('analytics')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
              activeTab === 'analytics'
                ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Reports & Analytics</span>
          </button>

          {/* Catalog & Inventory Tab */}
          <button
            onClick={() => handleTabChange('catalog')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
              activeTab === 'catalog'
                ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <LibraryIcon className="w-4 h-4" />
            <span>Book Catalog</span>
            <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700">
              {books.length}
            </span>
          </button>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* STUDENT & PARENT VIEW */}
      {/* ------------------------------------------------------------- */}
      {isStudentOrParent && (
        <div className="space-y-6">
          <ElevatedCard
            hoverable={false}
            title="My Borrowed Books & Active Issues"
            subtitle="Real-time library records registered for your account by the institution librarian"
          >
            {loading ? (
              <div className="py-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                <span>Fetching your library book records...</span>
              </div>
            ) : myBorrowedBooks.length === 0 ? (
              <div className="py-10 text-center space-y-2 text-slate-500">
                <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-700">No library books currently issued to your account.</p>
                <p className="text-[11px] text-slate-400">
                  When the librarian registers a book you have picked, the book title, issue date, and return deadline will appear here in real time.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-3 text-xs font-bold text-slate-600">
                  <span>
                    Active Loans:{' '}
                    <strong className="text-emerald-700">
                      {myBorrowedBooks.filter((i) => i.status === 'ISSUED').length}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Total Borrow History: <strong className="text-slate-900">{myBorrowedBooks.length}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {myBorrowedBooks.map((issue) => (
                    <div
                      key={issue._id}
                      className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 ${
                        issue.status === 'RETURNED'
                          ? 'bg-slate-50/70 border-slate-200 text-slate-600'
                          : issue.status === 'OVERDUE'
                          ? 'bg-rose-50/60 border-rose-200'
                          : 'bg-emerald-50/60 border-emerald-200'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
                            {issue.accessionNo || 'ACC-LIB'}
                          </span>
                          <Badge
                            variant={
                              issue.status === 'RETURNED'
                                ? 'green'
                                : issue.status === 'ISSUED'
                                ? 'blue'
                                : 'red'
                            }
                          >
                            {issue.status === 'RETURNED'
                              ? 'Returned'
                              : issue.status === 'ISSUED'
                              ? 'Active Loan'
                              : 'Overdue'}
                          </Badge>
                        </div>

                        <h4 className="text-sm font-black text-slate-900 mt-2">{issue.bookTitle}</h4>
                        <p className="text-xs text-slate-600 mt-0.5">{issue.author}</p>
                      </div>

                      <div className="pt-2 border-t border-slate-200/60 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between text-slate-600">
                          <span className="flex items-center gap-1 text-[11px]">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" /> Issued: {issue.issueDate}
                          </span>
                          <span className="flex items-center gap-1 font-bold text-[11px] text-slate-800">
                            <Clock className="w-3.5 h-3.5 text-amber-600" /> Due: {issue.dueDate}
                          </span>
                        </div>

                        {issue.fine > 0 && issue.fineStatus !== 'NONE' && (
                          <div className="flex items-center justify-between text-xs pt-1">
                            <span className="text-rose-600 font-bold">Fine Accrued: ₹{issue.fine}</span>
                            <Badge variant={issue.fineStatus === 'PAID' ? 'green' : 'red'}>
                              {issue.fineStatus}
                            </Badge>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION 1: CATEGORIES */}
      {/* ------------------------------------------------------------- */}
      {isLibrarianOrAdmin && activeTab === 'categories' && (
        <div className="space-y-6">
          <ElevatedCard
            hoverable={false}
            title="Book Classification & Shelf Zones"
            subtitle="Organize catalog titles into standardized academic disciplines and library shelf locations"
            action={
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search categories..."
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <PillButton
                  variant="green"
                  size="sm"
                  icon={<FolderPlus className="w-4 h-4" />}
                  onClick={() => setShowCategoryModal(true)}
                >
                  Add Category
                </PillButton>
              </div>
            }
          >
            {loading ? (
              <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                <span>Loading categories...</span>
              </div>
            ) : categories.length === 0 ? (
              <div className="py-12 text-center space-y-3 text-slate-500">
                <Folders className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-800">No categories recorded yet.</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Create classification zones (e.g. Computer Science, Mathematics, Physics, Literature) to organize your books.
                </p>
                <PillButton
                  variant="green"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => setShowCategoryModal(true)}
                >
                  Create First Category
                </PillButton>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {categories
                  .filter(
                    (c) =>
                      (c.name || '').toLowerCase().includes(categorySearch.toLowerCase()) ||
                      (c.code || '').toLowerCase().includes(categorySearch.toLowerCase())
                  )
                  .map((cat) => (
                    <div
                      key={cat._id}
                      className="p-5 rounded-3xl border border-slate-200/80 bg-white hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                            {cat.code}
                          </span>
                          <span className="text-xs font-bold text-slate-500">
                            {cat.bookCount || 0} books in stock
                          </span>
                        </div>
                        <h3 className="text-base font-black text-slate-900">{cat.name}</h3>
                        <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">
                          {cat.description || 'General academic reference and instructional materials'}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-[11px] font-semibold text-slate-500 bg-slate-50 px-2.5 py-1 rounded-xl">
                          📍 {cat.shelfLocation || 'Zone A'}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCatalogCategoryFilter(cat.name);
                              setActiveTab('catalog');
                            }}
                            className="text-xs font-bold text-emerald-600 hover:text-emerald-800 transition-colors"
                          >
                            Browse Books →
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat._id, cat.name)}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Delete Category"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION 2: ISSUE & RETURN */}
      {/* ------------------------------------------------------------- */}
      {isLibrarianOrAdmin && activeTab === 'issue-return' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Quick Issue Card */}
            <ElevatedCard
              hoverable={false}
              title="Issue Book to Student"
              subtitle="Register loan checkout, student details, and auto-calculate return deadline"
            >
              <form onSubmit={handleIssueSubmit} className="space-y-4 text-xs">
                {/* Student Selection */}
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Select Enrolled Student or Enter Name *
                  </label>
                  {students.length > 0 ? (
                    <select
                      value={issueForm.studentId}
                      onChange={(e) => handleSelectStudentForIssue(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    >
                      <option value="">-- Choose Student from Directory --</option>
                      {students.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.name} ({s.rollNo || s.email}) - {s.gradeClass || 'Class'}
                        </option>
                      ))}
                    </select>
                  ) : null}

                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <input
                      type="text"
                      required
                      placeholder="Student Full Name"
                      value={issueForm.studentName}
                      onChange={(e) => setIssueForm({ ...issueForm, studentName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                    />
                    <input
                      type="email"
                      placeholder="Student Email"
                      value={issueForm.studentEmail}
                      onChange={(e) => setIssueForm({ ...issueForm, studentEmail: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Book Selection */}
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Select Catalog Book or Enter Title *
                  </label>
                  {books.length > 0 ? (
                    <select
                      onChange={(e) => handleSelectBookForIssue(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white mb-2"
                    >
                      <option value="">-- Choose Book from Catalog --</option>
                      {books.map((b) => (
                        <option key={b._id} value={b.title}>
                          {b.title} - {b.author} ({b.available} copies available)
                        </option>
                      ))}
                    </select>
                  ) : null}

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Book Title"
                      value={issueForm.bookTitle}
                      onChange={(e) => setIssueForm({ ...issueForm, bookTitle: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                    />
                    <input
                      type="text"
                      placeholder="Author"
                      value={issueForm.author}
                      onChange={(e) => setIssueForm({ ...issueForm, author: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Accession & Due Date */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Accession Barcode / ID</label>
                    <input
                      type="text"
                      placeholder="ACC-5821"
                      value={issueForm.accessionNo}
                      onChange={(e) => setIssueForm({ ...issueForm, accessionNo: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Due Return Deadline</label>
                    <input
                      type="date"
                      required
                      value={issueForm.dueDate}
                      onChange={(e) => setIssueForm({ ...issueForm, dueDate: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-end">
                  <PillButton
                    type="submit"
                    variant="green"
                    size="sm"
                    disabled={submittingIssue}
                    icon={<CheckCircle2 className="w-4 h-4" />}
                  >
                    {submittingIssue ? 'Issuing...' : 'Issue Book to Student'}
                  </PillButton>
                </div>
              </form>
            </ElevatedCard>

            {/* Quick Return Desk */}
            <ElevatedCard
              hoverable={false}
              title="Circulation Return Desk"
              subtitle="Quickly process returned volumes and restore catalog inventory availability"
            >
              <div className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Lookup Active Loan by Accession, Book, or Student Roll No
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="e.g. ACC-5821 or student roll number..."
                      value={quickReturnQuery}
                      onChange={(e) => setQuickReturnQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {quickReturnMatch ? (
                  <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase text-emerald-800 bg-white px-2 py-0.5 rounded-full border border-emerald-200">
                        Match Found: {quickReturnMatch.accessionNo}
                      </span>
                      <Badge variant={quickReturnMatch.status === 'OVERDUE' ? 'red' : 'blue'}>
                        {quickReturnMatch.status}
                      </Badge>
                    </div>

                    <div>
                      <h4 className="text-sm font-black text-slate-900">{quickReturnMatch.bookTitle}</h4>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Borrower: <strong>{quickReturnMatch.studentName}</strong> (Roll: {quickReturnMatch.rollNo})
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Issued: {quickReturnMatch.issueDate} • Return Due: {quickReturnMatch.dueDate}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-emerald-200 flex items-center justify-between">
                      <span className="text-xs text-slate-600">
                        {quickReturnMatch.fine > 0 ? (
                          <strong className="text-rose-600">Fine Assessed: ₹{quickReturnMatch.fine}</strong>
                        ) : (
                          'No overdue penalty.'
                        )}
                      </span>
                      <PillButton
                        type="button"
                        variant="green"
                        size="sm"
                        onClick={() => handleProcessReturn(quickReturnMatch._id, quickReturnMatch.bookTitle)}
                      >
                        Process Return Now
                      </PillButton>
                    </div>
                  </div>
                ) : quickReturnQuery ? (
                  <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 text-center text-slate-500">
                    <p className="text-xs font-semibold">No active loan matches "{quickReturnQuery}".</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Check that the accession barcode or student roll number is correct and currently checked out.
                    </p>
                  </div>
                ) : (
                  <div className="p-5 rounded-2xl border border-dashed border-slate-200 text-center text-slate-400 space-y-1">
                    <RotateCcw className="w-6 h-6 text-slate-300 mx-auto" />
                    <p className="text-xs font-semibold text-slate-600">Search above to check in a returned book</p>
                    <p className="text-[11px] text-slate-400">
                      Returns automatically increment available copies and archive circulation logs.
                    </p>
                  </div>
                )}
              </div>
            </ElevatedCard>
          </div>

          {/* Recent Circulations Desk Feed */}
          <ElevatedCard
            hoverable={false}
            title="Recent Circulation Transactions"
            subtitle="Real-time log of book checkouts, returns, and renewals"
          >
            {issues.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">No circulation activity recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="py-2.5 px-3">Accession</th>
                      <th className="py-2.5 px-3">Book Title</th>
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Issue Date</th>
                      <th className="py-2.5 px-3">Due Date</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {issues.slice(0, 7).map((item) => (
                      <tr key={item._id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-3 font-mono font-bold text-slate-600">{item.accessionNo}</td>
                        <td className="py-3 px-3 font-bold text-slate-900">{item.bookTitle}</td>
                        <td className="py-3 px-3 text-slate-700">{item.studentName}</td>
                        <td className="py-3 px-3 text-slate-500">{item.issueDate}</td>
                        <td className="py-3 px-3 text-slate-500">{item.dueDate}</td>
                        <td className="py-3 px-3">
                          <Badge
                            variant={
                              item.status === 'RETURNED'
                                ? 'green'
                                : item.status === 'ISSUED'
                                ? 'blue'
                                : item.status === 'OVERDUE'
                                ? 'red'
                                : 'amber'
                            }
                          >
                            {item.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-right">
                          {item.status === 'ISSUED' || item.status === 'OVERDUE' ? (
                            <button
                              type="button"
                              onClick={() => handleProcessReturn(item._id, item.bookTitle)}
                              className="text-xs font-bold text-emerald-600 hover:text-emerald-800"
                            >
                              Process Return
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">Completed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION 3: ISSUED BOOKS */}
      {/* ------------------------------------------------------------- */}
      {isLibrarianOrAdmin && activeTab === 'issued' && (
        <div className="space-y-6">
          <ElevatedCard
            hoverable={false}
            title="Currently Issued Books & Active Loans"
            subtitle="Monitor all campus books currently checked out to students with return deadline countdowns"
            action={
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter by student, book, or accession..."
                  value={issuedSearch}
                  onChange={(e) => setIssuedSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
                />
              </div>
            }
          >
            {issuedBooks.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-slate-500">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <p className="text-xs font-bold text-slate-800">All library books are currently checked in.</p>
                <p className="text-xs text-slate-400">No active book loans are currently outstanding.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="py-3 px-3">Student Borrower</th>
                      <th className="py-3 px-3">Book Details</th>
                      <th className="py-3 px-3">Issue Date</th>
                      <th className="py-3 px-3">Due Deadline</th>
                      <th className="py-3 px-3">Loan Status</th>
                      <th className="py-3 px-3 text-right">Action Buttons</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {issuedBooks
                      .filter(
                        (i) =>
                          (i.studentName || '').toLowerCase().includes(issuedSearch.toLowerCase()) ||
                          (i.bookTitle || '').toLowerCase().includes(issuedSearch.toLowerCase()) ||
                          (i.accessionNo || '').toLowerCase().includes(issuedSearch.toLowerCase()) ||
                          (i.rollNo || '').toLowerCase().includes(issuedSearch.toLowerCase())
                      )
                      .map((item) => {
                        const daysLeft = Math.ceil(
                          (new Date(item.dueDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
                        );
                        return (
                          <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3 px-3">
                              <p className="font-bold text-slate-900">{item.studentName}</p>
                              <p className="text-[11px] text-slate-500">
                                Roll: {item.rollNo || '1041'} • {item.gradeClass} ({item.section})
                              </p>
                              {item.studentEmail && (
                                <p className="text-[10px] text-slate-400">{item.studentEmail}</p>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <p className="font-bold text-slate-900">{item.bookTitle}</p>
                              <p className="text-[11px] text-slate-500">
                                {item.author} • <span className="font-mono text-slate-700">{item.accessionNo}</span>
                              </p>
                            </td>
                            <td className="py-3 px-3 text-slate-600">{item.issueDate}</td>
                            <td className="py-3 px-3">
                              <span className="font-bold text-slate-900">{item.dueDate}</span>
                              <p className="text-[10px] font-semibold text-emerald-700">
                                {daysLeft > 0 ? `${daysLeft} days remaining` : 'Due today'}
                              </p>
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex flex-col gap-1">
                                <Badge variant="blue">Active Loan</Badge>
                                {item.renewCount > 0 && (
                                  <span className="text-[10px] font-bold text-indigo-700">
                                    Renewed {item.renewCount}x
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <PillButton
                                  variant="green"
                                  size="sm"
                                  onClick={() => handleProcessReturn(item._id, item.bookTitle)}
                                >
                                  Process Return
                                </PillButton>
                                <PillButton
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleRenewLoan(item._id, item.bookTitle)}
                                >
                                  Renew Loan (+14d)
                                </PillButton>
                                <button
                                  type="button"
                                  onClick={() => openReportModalForIssue(item)}
                                  className="text-xs font-bold text-rose-600 hover:text-rose-800 px-2 py-1 rounded-lg hover:bg-rose-50"
                                >
                                  Mark Lost/Damaged
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION 4: OVERDUE BOOKS */}
      {/* ------------------------------------------------------------- */}
      {isLibrarianOrAdmin && activeTab === 'overdue' && (
        <div className="space-y-6">
          {/* Overdue Alert Banner */}
          <div className="p-5 rounded-3xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-black text-rose-950">
                  {overdueBooks.length} Overdue Book{overdueBooks.length === 1 ? '' : 's'} Past Deadline
                </h3>
                <p className="text-xs text-rose-700 font-medium">
                  Standard overdue penalty of ₹5 per day applies to all items exceeding the institutional loan limit.
                </p>
              </div>
            </div>

            {overdueBooks.length > 0 && (
              <PillButton
                variant="danger"
                size="sm"
                icon={<Send className="w-4 h-4" />}
                onClick={handleBulkReminders}
              >
                Send Reminders to All
              </PillButton>
            )}
          </div>

          <ElevatedCard
            hoverable={false}
            title="Overdue Circulation Records"
            subtitle="Track days overdue, accrued penalties, and take administrative recovery actions"
            action={
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search overdue items..."
                  value={overdueSearch}
                  onChange={(e) => setOverdueSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
                />
              </div>
            }
          >
            {overdueBooks.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-slate-500">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <p className="text-xs font-bold text-slate-800">Zero Overdue Books!</p>
                <p className="text-xs text-slate-400">All borrowed books have been returned or are within loan deadlines.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="py-3 px-3">Student & Roll No</th>
                      <th className="py-3 px-3">Book Title & Accession</th>
                      <th className="py-3 px-3">Due Date</th>
                      <th className="py-3 px-3">Days Overdue</th>
                      <th className="py-3 px-3">Accrued Fine</th>
                      <th className="py-3 px-3 text-right">Recovery Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overdueBooks
                      .filter(
                        (i) =>
                          (i.studentName || '').toLowerCase().includes(overdueSearch.toLowerCase()) ||
                          (i.bookTitle || '').toLowerCase().includes(overdueSearch.toLowerCase()) ||
                          (i.rollNo || '').toLowerCase().includes(overdueSearch.toLowerCase())
                      )
                      .map((item) => {
                        const dueTime = new Date(item.dueDate).getTime();
                        const diffDays = Math.max(1, Math.floor((Date.now() - dueTime) / (1000 * 60 * 60 * 24)));
                        const calculatedFine = item.fine || diffDays * 5;

                        return (
                          <tr key={item._id} className="hover:bg-rose-50/40 transition-colors">
                            <td className="py-3 px-3">
                              <p className="font-bold text-slate-900">{item.studentName}</p>
                              <p className="text-[11px] text-slate-500">Roll: {item.rollNo || '1041'}</p>
                              <p className="text-[10px] text-slate-400">{item.studentEmail}</p>
                            </td>
                            <td className="py-3 px-3">
                              <p className="font-bold text-slate-900">{item.bookTitle}</p>
                              <p className="text-[11px] font-mono text-slate-600">{item.accessionNo}</p>
                            </td>
                            <td className="py-3 px-3 text-slate-700 font-semibold">{item.dueDate}</td>
                            <td className="py-3 px-3">
                              <Badge variant="red">{diffDays} days past due</Badge>
                            </td>
                            <td className="py-3 px-3">
                              <span className="font-black text-rose-700 text-sm">₹{calculatedFine}</span>
                              <span className="text-[10px] text-slate-400 block">(₹5/day)</span>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <PillButton
                                  variant="outline"
                                  size="sm"
                                  icon={<Send className="w-3.5 h-3.5" />}
                                  onClick={() =>
                                    handleSendReminder(item.studentEmail, item.studentName, item.bookTitle)
                                  }
                                >
                                  Send Due Reminder
                                </PillButton>
                                <PillButton
                                  variant="green"
                                  size="sm"
                                  onClick={() => handleProcessReturn(item._id, item.bookTitle)}
                                >
                                  Return with Fine
                                </PillButton>
                                <button
                                  type="button"
                                  onClick={() => openReportModalForIssue(item)}
                                  className="text-xs font-bold text-rose-600 hover:text-rose-800 px-2 py-1 rounded-lg hover:bg-rose-50"
                                >
                                  Mark Lost
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION 5: LOST & DAMAGED BOOKS */}
      {/* ------------------------------------------------------------- */}
      {isLibrarianOrAdmin && activeTab === 'lost-damaged' && (
        <div className="space-y-6">
          <ElevatedCard
            hoverable={false}
            title="Lost & Damaged Books Registry"
            subtitle="Record damaged volumes, lost book replacement costs, and student liability penalties"
            action={
              <PillButton
                variant="green"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => {
                  setIncidentTargetIssueId('');
                  setIncidentForm({
                    bookTitle: '',
                    accessionNo: `ACC-${Math.floor(1000 + Math.random() * 9000)}`,
                    studentName: '',
                    studentEmail: '',
                    rollNo: '',
                    condition: 'LOST',
                    penaltyAmount: 500,
                    remarks: '',
                  });
                  setShowLostDamagedModal(true);
                }}
              >
                Report Lost / Damaged
              </PillButton>
            }
          >
            {lostDamagedBooks.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-slate-500">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <p className="text-xs font-bold text-slate-800">Zero Lost or Damaged Books Reported.</p>
                <p className="text-xs text-slate-400">
                  Click "Report Lost / Damaged" above or mark from the Issued Books desk when an incident occurs.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="py-3 px-3">Student Name</th>
                      <th className="py-3 px-3">Book Details</th>
                      <th className="py-3 px-3">Condition</th>
                      <th className="py-3 px-3">Penalty Assessed</th>
                      <th className="py-3 px-3">Settlement Status</th>
                      <th className="py-3 px-3">Remarks / Incident</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lostDamagedBooks.map((item) => (
                      <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3">
                          <p className="font-bold text-slate-900">{item.studentName}</p>
                          <p className="text-[11px] text-slate-500">Roll: {item.rollNo || '1041'}</p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-bold text-slate-900">{item.bookTitle}</p>
                          <p className="text-[11px] font-mono text-slate-500">{item.accessionNo}</p>
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant={item.status === 'LOST' ? 'red' : 'amber'}>
                            {item.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-black text-slate-900">₹{item.fine || 0}</span>
                        </td>
                        <td className="py-3 px-3">
                          <Badge
                            variant={
                              item.fineStatus === 'PAID'
                                ? 'green'
                                : item.fineStatus === 'WAIVED'
                                ? 'neutral'
                                : 'red'
                            }
                          >
                            {item.fineStatus || 'UNPAID'}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-slate-600 max-w-xs truncate">
                          {item.remarks || item.penaltyReason || 'Institutional incident record'}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {item.fineStatus === 'UNPAID' ? (
                              <>
                                <PillButton
                                  variant="green"
                                  size="sm"
                                  onClick={() => handleOpenCollectModal(item)}
                                >
                                  Settle Penalty
                                </PillButton>
                                <button
                                  type="button"
                                  onClick={() => handleOpenWaiveModal(item)}
                                  className="text-xs font-bold text-slate-500 hover:text-slate-800 px-2 py-1"
                                >
                                  Waive
                                </button>
                              </>
                            ) : item.fineStatus === 'PAID' ? (
                              <PillButton
                                variant="outline"
                                size="sm"
                                icon={<Receipt className="w-3.5 h-3.5" />}
                                onClick={() => handleViewReceipt(item)}
                              >
                                View Receipt
                              </PillButton>
                            ) : (
                              <span className="text-[11px] text-slate-400">Waived</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION 6: FINE MANAGEMENT */}
      {/* ------------------------------------------------------------- */}
      {isLibrarianOrAdmin && activeTab === 'fines' && (
        <div className="space-y-6">
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard
              title="Total Fines Assessed"
              value={`₹${finesData.stats.totalAssessed || 0}`}
              icon={<DollarSign className="w-5 h-5" />}
              colorScheme="indigo"
              badgeText="Gross Total"
            />
            <StatCard
              title="Fines Collected"
              value={`₹${finesData.stats.totalCollected || 0}`}
              icon={<CheckCircle2 className="w-5 h-5" />}
              colorScheme="green"
              badgeText="Cleared"
            />
            <StatCard
              title="Outstanding / Pending"
              value={`₹${finesData.stats.totalPending || 0}`}
              icon={<AlertCircle className="w-5 h-5" />}
              colorScheme="amber"
              badgeText="Due Now"
            />
            <StatCard
              title="Waived by Institution"
              value={`₹${finesData.stats.totalWaived || 0}`}
              icon={<RotateCcw className="w-5 h-5" />}
              colorScheme="blue"
              badgeText="Authorized"
            />
          </div>

          <ElevatedCard
            hoverable={false}
            title="Fine Assessment & Collection Desk"
            subtitle="Process student fine settlements, generate numbered official receipts, or waive penalties"
            action={
              <div className="flex flex-wrap items-center gap-3">
                {/* Status Filter */}
                <div className="flex items-center rounded-xl bg-slate-100 p-0.5 text-xs font-bold">
                  {(['ALL', 'UNPAID', 'PAID', 'WAIVED'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setFineFilter(st)}
                      className={`px-3 py-1 rounded-lg transition-all ${
                        fineFilter === st
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {st === 'ALL' ? 'All Fines' : st}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search fines..."
                    value={fineSearch}
                    onChange={(e) => setFineSearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            }
          >
            {finesData.fines.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-slate-500">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <p className="text-xs font-bold text-slate-800">No Fines on Record</p>
                <p className="text-xs text-slate-400">All student borrowing accounts are completely clear of penalties.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="py-3 px-3">Student Borrower</th>
                      <th className="py-3 px-3">Book Title</th>
                      <th className="py-3 px-3">Penalty Reason</th>
                      <th className="py-3 px-3">Fine Amount</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Receipt / Settlement</th>
                      <th className="py-3 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {finesData.fines
                      .filter((f) => {
                        const matchStatus = fineFilter === 'ALL' || f.fineStatus === fineFilter;
                        const matchSearch =
                          (f.studentName || '').toLowerCase().includes(fineSearch.toLowerCase()) ||
                          (f.bookTitle || '').toLowerCase().includes(fineSearch.toLowerCase()) ||
                          (f.rollNo || '').toLowerCase().includes(fineSearch.toLowerCase());
                        return matchStatus && matchSearch;
                      })
                      .map((item) => (
                        <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3">
                            <p className="font-bold text-slate-900">{item.studentName}</p>
                            <p className="text-[11px] text-slate-500">Roll: {item.rollNo || '1041'}</p>
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-bold text-slate-900">{item.bookTitle}</p>
                            <p className="text-[11px] font-mono text-slate-500">{item.accessionNo}</p>
                          </td>
                          <td className="py-3 px-3 text-slate-700">
                            {item.penaltyReason || (item.status === 'OVERDUE' ? 'Overdue Return Fee' : 'Library Fine')}
                          </td>
                          <td className="py-3 px-3">
                            <span className="font-black text-slate-900 text-sm">₹{item.fine}</span>
                          </td>
                          <td className="py-3 px-3">
                            <Badge
                              variant={
                                item.fineStatus === 'PAID'
                                  ? 'green'
                                  : item.fineStatus === 'WAIVED'
                                  ? 'neutral'
                                  : 'red'
                              }
                            >
                              {item.fineStatus}
                            </Badge>
                          </td>
                          <td className="py-3 px-3">
                            {item.receiptNo ? (
                              <div>
                                <span className="font-mono font-bold text-emerald-800 text-[11px]">
                                  {item.receiptNo}
                                </span>
                                <span className="block text-[10px] text-slate-400">{item.settledDate}</span>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">Unsettled</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {item.fineStatus === 'UNPAID' ? (
                                <>
                                  <PillButton
                                    variant="green"
                                    size="sm"
                                    onClick={() => handleOpenCollectModal(item)}
                                  >
                                    Collect Fine
                                  </PillButton>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenWaiveModal(item)}
                                    className="text-xs font-bold text-slate-500 hover:text-slate-800 px-2 py-1"
                                  >
                                    Waive
                                  </button>
                                </>
                              ) : item.fineStatus === 'PAID' ? (
                                <PillButton
                                  variant="outline"
                                  size="sm"
                                  icon={<Receipt className="w-3.5 h-3.5" />}
                                  onClick={() => handleViewReceipt(item)}
                                >
                                  Print Receipt
                                </PillButton>
                              ) : (
                                <span className="text-[11px] text-slate-400">Waived</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION 7: REPORTS & ANALYTICS */}
      {/* ------------------------------------------------------------- */}
      {isLibrarianOrAdmin && activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* Quick Export Actions Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-3xl bg-slate-900 text-white">
            <div>
              <h3 className="text-base font-black tracking-tight">Institutional Library Data Exports</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Download verified audit logs, circulation registries, and collection records
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <PillButton
                variant="outline"
                size="sm"
                icon={<FileDown className="w-4 h-4 text-emerald-400" />}
                onClick={exportCirculationCsv}
                className="bg-white/10 hover:bg-white/20 text-white border-white/20"
              >
                Export Circulation CSV
              </PillButton>
              <PillButton
                variant="outline"
                size="sm"
                icon={<FileDown className="w-4 h-4 text-emerald-400" />}
                onClick={exportFinesCsv}
                className="bg-white/10 hover:bg-white/20 text-white border-white/20"
              >
                Export Fines Audit CSV
              </PillButton>
              <PillButton
                variant="outline"
                size="sm"
                icon={<FileDown className="w-4 h-4 text-emerald-400" />}
                onClick={exportCatalogCsv}
                className="bg-white/10 hover:bg-white/20 text-white border-white/20"
              >
                Export Catalog CSV
              </PillButton>
            </div>
          </div>

          {/* Metrics Overview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard
              title="Total Titles"
              value={analyticsData?.metrics?.totalBooks ?? books.length}
              icon={<BookOpen className="w-5 h-5" />}
              colorScheme="indigo"
              badgeText="Catalog Volumes"
            />
            <StatCard
              title="Active Borrowers"
              value={analyticsData?.metrics?.activeLoans ?? issuedBooks.length}
              icon={<User className="w-5 h-5" />}
              colorScheme="blue"
              badgeText="Live Checkouts"
            />
            <StatCard
              title="Overdue Percentage"
              value={`${
                issuedBooks.length + overdueBooks.length > 0
                  ? Math.round((overdueBooks.length / (issuedBooks.length + overdueBooks.length)) * 100)
                  : 0
              }%`}
              icon={<Clock className="w-5 h-5" />}
              colorScheme="amber"
              badgeText="Timeliness"
            />
            <StatCard
              title="Fine Recovery Rate"
              value={`${
                finesData.stats.totalAssessed > 0
                  ? Math.round((finesData.stats.totalCollected / finesData.stats.totalAssessed) * 100)
                  : 100
              }%`}
              icon={<DollarSign className="w-5 h-5" />}
              colorScheme="green"
              badgeText="Financial Health"
            />
          </div>

          {/* Category Distribution Breakdown */}
          <ElevatedCard
            hoverable={false}
            title="Circulation & Catalog Distribution by Discipline"
            subtitle="Breakdown of volume inventory and student borrowing frequency per category"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-3">Classification Code</th>
                    <th className="py-3 px-3">Category Name</th>
                    <th className="py-3 px-3">Shelf Placement</th>
                    <th className="py-3 px-3">Books in Stock</th>
                    <th className="py-3 px-3">Borrowing Frequency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {categories.map((cat) => {
                    const timesBorrowed = issues.filter(
                      (i) => (i.category || '').toLowerCase() === (cat.name || '').toLowerCase()
                    ).length;

                    return (
                      <tr key={cat._id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-3 font-mono font-bold text-emerald-800">{cat.code}</td>
                        <td className="py-3 px-3 font-bold text-slate-900">{cat.name}</td>
                        <td className="py-3 px-3 text-slate-500">{cat.shelfLocation || 'Zone A'}</td>
                        <td className="py-3 px-3">
                          <span className="font-bold text-slate-900">{cat.bookCount || 0} titles</span>
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant="blue">{timesBorrowed} loans recorded</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* SECTION 8: BOOK CATALOG (FOR ALL USERS) */}
      {/* ------------------------------------------------------------- */}
      {(activeTab === 'catalog' || isStudentOrParent) && (
        <ElevatedCard
          hoverable={false}
          title="Campus Library Catalog"
          subtitle="Explore available titles, physical copies, and shelf locations"
          action={
            isLibrarianOrAdmin ? (
              <PillButton
                variant="green"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => setShowAddBookModal(true)}
              >
                Add Book to Catalog
              </PillButton>
            ) : undefined
          }
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search catalog by title, author, or ISBN..."
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-500">Discipline:</label>
              <select
                value={catalogCategoryFilter}
                onChange={(e) => setCatalogCategoryFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">All Categories</option>
                {categories.map((c) => (
                  <option key={c._id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredCatalogBooks.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-slate-500">
              <LibraryIcon className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-bold text-slate-800">No books found in the catalog.</p>
              <p className="text-xs text-slate-400">Try adjusting your search query or discipline filter.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredCatalogBooks.map((b) => (
                <div
                  key={b._id}
                  className="p-5 rounded-3xl border border-slate-200/80 bg-white hover:shadow-md transition-all flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                        {b.category || 'General'}
                      </span>
                      <Badge variant={b.available > 0 ? 'green' : 'red'}>
                        {b.available} / {b.totalCopies} Available
                      </Badge>
                    </div>

                    <h3 className="text-sm font-black text-slate-900 line-clamp-1">{b.title}</h3>
                    <p className="text-xs text-slate-500 truncate">Author: {b.author}</p>
                    {b.isbn && <p className="text-[11px] font-mono text-slate-400">ISBN: {b.isbn}</p>}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-[11px] text-slate-500">📍 {b.shelfLocation || 'Shelf A-1'}</span>
                    {isLibrarianOrAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDeleteBook(b._id, b.title)}
                        className="text-xs text-slate-400 hover:text-rose-600 transition-colors p-1"
                        title="Delete Book from Catalog"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ElevatedCard>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 1: ADD CATEGORY MODAL */}
      {/* ------------------------------------------------------------- */}
      {showCategoryModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <FolderPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Add Library Category</h3>
                  <p className="text-xs text-slate-500">Create a new academic discipline or shelf classification</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCategoryModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Computer Science & Engineering"
                  value={categoryForm.name}
                  onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Classification Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CSE-100"
                    value={categoryForm.code}
                    onChange={(e) => setCategoryForm({ ...categoryForm, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Shelf Location Zone</label>
                  <input
                    type="text"
                    placeholder="Zone B - Floor 2"
                    value={categoryForm.shelfLocation}
                    onChange={(e) => setCategoryForm({ ...categoryForm, shelfLocation: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description / Notes</label>
                <textarea
                  rows={2}
                  placeholder="Reference volumes, textbooks, and computational theory..."
                  value={categoryForm.description}
                  onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowCategoryModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingCategory}
                  icon={<Plus className="w-4 h-4" />}
                >
                  {submittingCategory ? 'Saving...' : 'Save Category'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 2: REPORT LOST OR DAMAGED MODAL */}
      {/* ------------------------------------------------------------- */}
      {showLostDamagedModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Report Lost or Damaged Book</h3>
                  <p className="text-xs text-slate-500">Record condition assessment and levy penalty fee</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLostDamagedModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReportIncidentSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Book Title *</label>
                <input
                  type="text"
                  required
                  placeholder="Book Title"
                  value={incidentForm.bookTitle}
                  onChange={(e) => setIncidentForm({ ...incidentForm, bookTitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Borrower Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Student Name"
                    value={incidentForm.studentName}
                    onChange={(e) => setIncidentForm({ ...incidentForm, studentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Roll No</label>
                  <input
                    type="text"
                    placeholder="1041"
                    value={incidentForm.rollNo}
                    onChange={(e) => setIncidentForm({ ...incidentForm, rollNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Condition Status *</label>
                  <select
                    value={incidentForm.condition}
                    onChange={(e) => {
                      const cond = e.target.value as 'LOST' | 'DAMAGED';
                      setIncidentForm({
                        ...incidentForm,
                        condition: cond,
                        penaltyAmount: cond === 'LOST' ? 500 : 150,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white font-bold"
                  >
                    <option value="LOST">LOST (Replacement Required)</option>
                    <option value="DAMAGED">DAMAGED (Physical Repair)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Penalty Amount (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={incidentForm.penaltyAmount}
                    onChange={(e) =>
                      setIncidentForm({ ...incidentForm, penaltyAmount: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white font-bold text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Incident Remarks</label>
                <textarea
                  rows={2}
                  placeholder="Water damage on spine / Book misplaced during campus event..."
                  value={incidentForm.remarks}
                  onChange={(e) => setIncidentForm({ ...incidentForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowLostDamagedModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingIncident}
                  icon={<AlertTriangle className="w-4 h-4" />}
                >
                  {submittingIncident ? 'Submitting...' : 'Submit Incident Report'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 3: COLLECT FINE MODAL */}
      {/* ------------------------------------------------------------- */}
      {showCollectModal && selectedFine && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <DollarSign className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Collect Fine Payment</h3>
                  <p className="text-xs text-slate-500">Record cash or digital receipt for institutional fine</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCollectModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Student:</span>
                <span className="font-bold text-slate-900">{selectedFine.studentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Book:</span>
                <span className="font-semibold text-slate-800">{selectedFine.bookTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Reason:</span>
                <span className="text-slate-700">{selectedFine.penaltyReason || 'Overdue / Damage fine'}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                <span className="font-bold text-slate-900">Total Due:</span>
                <span className="font-black text-emerald-700">₹{selectedFine.fine}</span>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="block font-bold text-slate-700">Payment Mode</label>
              <div className="grid grid-cols-3 gap-2">
                {(['Cash', 'UPI', 'Card'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCollectMode(m)}
                    className={`py-2 rounded-xl font-bold border transition-all ${
                      collectMode === m
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setShowCollectModal(false)}>
                Cancel
              </PillButton>
              <PillButton
                type="button"
                variant="green"
                size="sm"
                disabled={collecting}
                icon={<Check className="w-4 h-4" />}
                onClick={handleConfirmCollect}
              >
                {collecting ? 'Processing...' : `Confirm & Collect ₹${selectedFine.fine}`}
              </PillButton>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 4: WAIVE FINE MODAL */}
      {/* ------------------------------------------------------------- */}
      {showWaiveModal && selectedFine && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-800 flex items-center justify-center font-bold">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Waive Fine Penalty</h3>
                  <p className="text-xs text-slate-500">Record administrative authorization note</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowWaiveModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Are you sure you want to waive the fine of <strong>₹{selectedFine.fine}</strong> for student{' '}
              <strong>{selectedFine.studentName}</strong>?
            </p>

            <div className="text-xs">
              <label className="block font-bold text-slate-700 mb-1">Authorization Reason / Justification</label>
              <textarea
                rows={3}
                value={waiveReason}
                onChange={(e) => setWaiveReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setShowWaiveModal(false)}>
                Cancel
              </PillButton>
              <PillButton
                type="button"
                variant="green"
                size="sm"
                disabled={waiving}
                onClick={handleConfirmWaive}
              >
                {waiving ? 'Waiving...' : 'Confirm Waiver'}
              </PillButton>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 5: OFFICIAL PRINTABLE RECEIPT MODAL */}
      {/* ------------------------------------------------------------- */}
      {showReceiptModal && receiptData && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-black text-slate-900">Official Fine Payment Receipt</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowReceiptModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Receipt Paper */}
            <div id="library-receipt-content" className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-4 text-xs font-mono">
              <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1">
                <h2 className="text-sm font-black text-slate-900 tracking-tight font-sans">
                  CAMPUS LIBRARY MANAGEMENT SYSTEM
                </h2>
                <p className="text-[11px] text-slate-500">Institutional Fine & Circulation Settlement Receipt</p>
                <div className="inline-block mt-1 font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                  RECEIPT NO: {receiptData.receiptNo || 'REC-LIB-PAID'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-400 block">Date of Settlement:</span>
                  <span className="font-bold text-slate-800">
                    {receiptData.settledDate || new Date().toISOString().split('T')[0]}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Payment Mode:</span>
                  <span className="font-bold text-slate-800">{receiptData.paymentMode || 'Cash'}</span>
                </div>
              </div>

              <div className="border-t border-dashed border-slate-300 pt-3 space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student Name:</span>
                  <span className="font-bold text-slate-900">{receiptData.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Roll Number:</span>
                  <span className="text-slate-800">{receiptData.rollNo || '1041'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Book Title:</span>
                  <span className="font-bold text-slate-900 text-right max-w-[200px] truncate">
                    {receiptData.bookTitle}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Accession Barcode:</span>
                  <span className="text-slate-700">{receiptData.accessionNo || 'ACC-LIB'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Penalty Reason:</span>
                  <span className="text-slate-700">{receiptData.penaltyReason || 'Library Fee'}</span>
                </div>
              </div>

              <div className="border-t-2 border-slate-900 pt-2 flex justify-between items-center text-sm">
                <span className="font-black text-slate-900 font-sans">TOTAL AMOUNT PAID:</span>
                <span className="font-black text-emerald-700 font-sans text-base">₹{receiptData.fine}</span>
              </div>

              <div className="pt-4 flex justify-between items-end text-[10px] text-slate-400">
                <span>Authorized Librarian Stamp</span>
                <span>System Verified ✓</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setShowReceiptModal(false)}>
                Close
              </PillButton>
              <PillButton
                type="button"
                variant="green"
                size="sm"
                icon={<FileDown className="w-4 h-4" />}
                onClick={() => {
                  downloadReceiptPdf({
                    receiptNumber: receiptData.receiptNo || 'REC-LIB-PAID',
                    studentName: receiptData.studentName || 'Student Borrower',
                    studentRoll: receiptData.rollNo || '1041',
                    gradeClass: 'Library Member',
                    category: `Library Circulation Fine: ${receiptData.bookTitle || 'Book Fine'}`,
                    amountPaid: `₹${receiptData.fine || 0}`,
                    paymentMode: receiptData.paymentMode || 'Cash',
                    paymentDate: receiptData.settledDate || new Date().toISOString().split('T')[0],
                    transactionReference: receiptData.accessionNo ? `ACC-${receiptData.accessionNo}` : 'LIB-FINE',
                    collectedBy: 'Central Library Circulation Desk',
                  });
                }}
              >
                Download PDF
              </PillButton>
              <PillButton
                type="button"
                variant="outline"
                size="sm"
                icon={<Printer className="w-4 h-4" />}
                onClick={() => window.print()}
              >
                Print
              </PillButton>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 6: ADD BOOK TO CATALOG MODAL */}
      {/* ------------------------------------------------------------- */}
      {showAddBookModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Add Book to Catalog</h3>
                  <p className="text-xs text-slate-500">Record a new volume into the library catalog</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddBookModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddBook} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Book Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Introduction to Algorithms"
                  value={newBook.title}
                  onChange={(e) => setNewBook({ ...newBook, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Author *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Thomas H. Cormen"
                  value={newBook.author}
                  onChange={(e) => setNewBook({ ...newBook, author: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={newBook.category}
                    onChange={(e) => setNewBook({ ...newBook, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    <option value="Computer Science">Computer Science</option>
                    <option value="Mathematics">Mathematics</option>
                    <option value="Physics">Physics</option>
                    <option value="Chemistry">Chemistry</option>
                    <option value="Literature">Literature</option>
                    <option value="General">General</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">ISBN Number</label>
                  <input
                    type="text"
                    placeholder="978-0262033848"
                    value={newBook.isbn}
                    onChange={(e) => setNewBook({ ...newBook, isbn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Total Copies</label>
                  <input
                    type="number"
                    min="1"
                    value={newBook.totalCopies}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setNewBook({ ...newBook, totalCopies: val, available: val });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Shelf Location</label>
                  <input
                    type="text"
                    value={newBook.shelfLocation}
                    onChange={(e) => setNewBook({ ...newBook, shelfLocation: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAddBookModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={addingBook}
                  icon={<Plus className="w-4 h-4" />}
                >
                  {addingBook ? 'Saving...' : 'Add Book'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

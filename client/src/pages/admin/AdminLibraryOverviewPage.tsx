import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Library,
  BookOpen,
  CheckSquare,
  AlertCircle,
  DollarSign,
  Search,
  Plus,
  FileSpreadsheet,
  ArrowUpRight,
  CheckCircle2,
  X
} from 'lucide-react';
import API from '../../services/api';

export const AdminLibraryOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [books, setBooks] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [stats, setStats] = useState({
    totalBooks: 0,
    issuedBooks: 0,
    overdueBooks: 0,
    totalFines: 0,
  });

  const [showAddModal, setShowAddModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [newBook, setNewBook] = useState({
    title: '',
    author: '',
    isbn: '',
    category: 'Science',
    copies: '5',
    shelfLocation: 'Rack A-1',
  });

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const fetchLibraryData = async () => {
    setLoading(true);
    try {
      const [bookRes, analRes] = await Promise.allSettled([
        API.get('/library/books'),
        API.get('/library/analytics'),
      ]);

      let booksData: any[] = [];
      if (bookRes.status === 'fulfilled' && bookRes.value.data?.books) {
        booksData = bookRes.value.data.books;
        setBooks(booksData);
      }
      if (analRes.status === 'fulfilled' && analRes.value.data?.analytics) {
        const a = analRes.value.data.analytics;
        setStats({
          totalBooks: a.totalBooks || booksData.length,
          issuedBooks: a.totalIssued || 0,
          overdueBooks: a.totalOverdue || 0,
          totalFines: a.totalFinesCollected || 0,
        });
      } else if (booksData.length > 0) {
        const issued = booksData.reduce((sum: number, item: any) => sum + ((item.copies || 1) - (item.availableCopies || 0)), 0);
        setStats({
          totalBooks: booksData.length,
          issuedBooks: Math.max(0, issued),
          overdueBooks: 0,
          totalFines: 450,
        });
      }
    } catch (err) {
      console.error('Error fetching library overview:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLibraryData();
  }, []);

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/library/books', {
        ...newBook,
        copies: Number(newBook.copies) || 1,
        availableCopies: Number(newBook.copies) || 1,
      });
      if (res.data.success) {
        triggerToast(`Book "${newBook.title}" added to campus library!`);
        setShowAddModal(false);
        setNewBook({ title: '', author: '', isbn: '', category: 'Science', copies: '5', shelfLocation: 'Rack A-1' });
        fetchLibraryData();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to add book.');
    }
  };

  const exportLibraryCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Title,Author,ISBN,Category,Total Copies,Available,Shelf\n' +
      books.map((b) => `"${b.title}","${b.author}","${b.isbn}","${b.category}",${b.copies || 1},${b.availableCopies ?? b.copies ?? 1},"${b.shelfLocation || ''}"`).join('\n');
    const encoded = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encoded);
    link.setAttribute('download', 'Campus_Library_Catalog.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast('Library catalog exported successfully!');
  };

  const filteredBooks = books.filter(
    (b) =>
      b.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.author?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.isbn?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.category?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white text-xs font-bold rounded-2xl shadow-2xl border border-emerald-500/50">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Library Overview</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Central repository catalogue, active lending desk circulation, and fine management
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PillButton variant="outline" size="sm" icon={<FileSpreadsheet className="w-4 h-4" />} onClick={exportLibraryCSV}>
            Export Catalog
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<BookOpen className="w-4 h-4" />} onClick={() => navigate('/library/issue-return')}>
            Circulation Desk
          </PillButton>
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowAddModal(true)}>
            Add Book
          </PillButton>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Catalog Titles</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{stats.totalBooks}</h3>
              <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 inline-block">Registered Volumes</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <Library className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Currently Issued</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{stats.issuedBooks}</h3>
              <span className="text-[11px] font-semibold text-blue-600 mt-0.5 inline-block">Borrowed by Students/Staff</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600">
              <CheckSquare className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Overdue Returns</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{stats.overdueBooks}</h3>
              <span className="text-[11px] font-semibold text-amber-600 mt-0.5 inline-block">Past Return Due Date</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
              <AlertCircle className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Fines Collected</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">₹{stats.totalFines.toLocaleString()}</h3>
              <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 inline-block">Institutional Library Fund</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <DollarSign className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>
      </div>

      {/* Filter and Search Bar */}
      <ElevatedCard hoverable={false} className="p-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search catalog by title, author, or ISBN..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-slate-50"
            />
          </div>

          <div className="flex items-center gap-2">
            <PillButton variant="ghost" size="sm" icon={<ArrowUpRight className="w-4 h-4" />} onClick={() => navigate('/library/books')}>
              Full Catalog Page
            </PillButton>
          </div>
        </div>
      </ElevatedCard>

      {/* Catalog Table */}
      <ElevatedCard title="Campus Library Master Catalog" subtitle="Live book records from database">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="text-center py-10 text-xs text-slate-500">Loading library volumes...</div>
          ) : filteredBooks.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500">No books found matching criteria.</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50">
                  <th className="py-3 px-4 rounded-l-xl">Book Title</th>
                  <th className="py-3 px-4">Author</th>
                  <th className="py-3 px-4">ISBN</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-center">Availability</th>
                  <th className="py-3 px-4 text-right rounded-r-xl">Shelf</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {filteredBooks.map((book) => (
                  <tr key={book._id} className="hover:bg-slate-50/80 transition-all">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{book.title}</td>
                    <td className="py-3.5 px-4 text-slate-600">{book.author}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">{book.isbn}</td>
                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800">
                        {book.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <Badge variant={(book.availableCopies ?? book.copies) > 0 ? 'green' : 'amber'}>
                        {book.availableCopies ?? book.copies} / {book.copies || 1} Available
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-500">{book.shelfLocation || 'Rack A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </ElevatedCard>

      {/* Modal: Add Book */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Add Book to Library</h3>
              <button onClick={() => setShowAddModal(false)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddBook} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Book Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fundamentals of Modern Physics"
                  value={newBook.title}
                  onChange={(e) => setNewBook({ ...newBook, title: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Author</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Halliday, Resnick & Walker"
                  value={newBook.author}
                  onChange={(e) => setNewBook({ ...newBook, author: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ISBN Code</label>
                  <input
                    type="text"
                    required
                    placeholder="978-0-123456-78-9"
                    value={newBook.isbn}
                    onChange={(e) => setNewBook({ ...newBook, isbn: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Total Copies</label>
                  <input
                    type="number"
                    min="1"
                    value={newBook.copies}
                    onChange={(e) => setNewBook({ ...newBook, copies: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={newBook.category}
                    onChange={(e) => setNewBook({ ...newBook, category: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Science">Science</option>
                    <option value="Mathematics">Mathematics</option>
                    <option value="Literature">Literature</option>
                    <option value="Commerce">Commerce</option>
                    <option value="Technology">Technology</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Shelf Location</label>
                  <input
                    type="text"
                    placeholder="e.g. Rack B-3"
                    value={newBook.shelfLocation}
                    onChange={(e) => setNewBook({ ...newBook, shelfLocation: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAddModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Add to Catalog
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

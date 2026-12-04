import React, { useState, useEffect, useRef } from 'react';
import { Search, Bell, User as UserIcon, LogOut, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import type { User } from '../../types';
import API from '../../services/api';

interface NavbarProps {
  user: User | null;
  onLogout: () => void;
  toggleSidebar?: () => void;
}

interface SearchResults {
  students: Array<{ _id: string; studentId: string; name: string; gradeClass?: string; section?: string }>;
  teachers: Array<{ _id: string; name: string; department?: string; email?: string }>;
  books: Array<{ _id: string; title: string; author: string }>;
  notices: Array<{ _id: string; title: string; category?: string }>;
  departments: Array<{ _id: string; name: string; code?: string }>;
}

export const Navbar: React.FC<NavbarProps> = ({ user, onLogout }) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const [noticeCount, setNoticeCount] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResults | null>(null);
  const [searching, setSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchNoticeCount = async () => {
      try {
        const res = await API.get('/notices');
        setNoticeCount(res.data.count || res.data.notices?.length || 0);
      } catch {
        // Silently continue if network busy
      }
    };
    fetchNoticeCount();
    const interval = setInterval(fetchNoticeCount, 60000);
    window.addEventListener('eduos_notices_updated', fetchNoticeCount);
    return () => {
      clearInterval(interval);
      window.removeEventListener('eduos_notices_updated', fetchNoticeCount);
    };
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSearchResults(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults(null);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await API.get('/admin/search', { params: { q } });
        setSearchResults(res.data?.data || null);
        setShowSearchResults(true);
      } catch {
        setSearchResults(null);
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const hasAnyResults = Boolean(
    searchResults &&
      (searchResults.students.length > 0 ||
        searchResults.teachers.length > 0 ||
        searchResults.books.length > 0 ||
        searchResults.notices.length > 0 ||
        searchResults.departments.length > 0)
  );

  const navigateAndClose = (path: string) => {
    setShowSearchResults(false);
    setSearchQuery('');
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3 shadow-xs">
      {/* Live Global Search Bar */}
      <div className="flex items-center gap-3 flex-1 max-w-md" ref={searchBoxRef}>
        <div className="relative w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => searchResults && setShowSearchResults(true)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search students, faculty, books, notices..."
            className="w-full pl-10 pr-8 py-2 text-xs font-medium rounded-full bg-slate-100/80 border border-slate-200 focus:outline-none focus:border-blue-500 focus:bg-white focus:ring-3 focus:ring-blue-100 transition-all duration-200"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchResults(null);
                setShowSearchResults(false);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {showSearchResults && searchQuery.trim().length >= 2 && (
            <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50 max-h-80 overflow-y-auto text-xs">
              {searching ? (
                <p className="px-4 py-3 text-slate-500 font-medium">Searching database...</p>
              ) : !hasAnyResults ? (
                <p className="px-4 py-3 text-slate-500 font-medium">No matching records found.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {searchResults!.students.map((s) => (
                    <button
                      key={`stu-${s._id}`}
                      type="button"
                      onClick={() => navigateAndClose(`/students/${s.studentId}`)}
                      className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center justify-between"
                    >
                      <span className="font-bold text-slate-800">{s.name}</span>
                      <span className="text-[10px] font-semibold text-emerald-700">Student • {s.gradeClass || s.studentId}</span>
                    </button>
                  ))}
                  {searchResults!.teachers.map((t) => (
                    <button
                      key={`tch-${t._id}`}
                      type="button"
                      onClick={() => navigateAndClose('/faculty')}
                      className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center justify-between"
                    >
                      <span className="font-bold text-slate-800">{t.name}</span>
                      <span className="text-[10px] font-semibold text-blue-700">Faculty • {t.department || 'Staff'}</span>
                    </button>
                  ))}
                  {searchResults!.books.map((b) => (
                    <button
                      key={`bk-${b._id}`}
                      type="button"
                      onClick={() => navigateAndClose('/library/books')}
                      className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center justify-between"
                    >
                      <span className="font-bold text-slate-800">{b.title}</span>
                      <span className="text-[10px] font-semibold text-indigo-700">Book • {b.author}</span>
                    </button>
                  ))}
                  {searchResults!.notices.map((n) => (
                    <button
                      key={`nt-${n._id}`}
                      type="button"
                      onClick={() => navigateAndClose('/communication/notices')}
                      className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center justify-between"
                    >
                      <span className="font-bold text-slate-800">{n.title}</span>
                      <span className="text-[10px] font-semibold text-amber-700">Notice</span>
                    </button>
                  ))}
                  {searchResults!.departments.map((d) => (
                    <button
                      key={`dp-${d._id}`}
                      type="button"
                      onClick={() => navigateAndClose('/academics/departments')}
                      className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center justify-between"
                    >
                      <span className="font-bold text-slate-800">{d.name}</span>
                      <span className="text-[10px] font-semibold text-slate-600">Dept • {d.code || ''}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Navbar Controls */}
      <div className="flex items-center gap-4 shrink-0">
        {/* Platform Edition Badge */}
        <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
          <img src="/logo.png" alt="Edu Sync AI" className="w-4 h-4 rounded-md object-cover" />
          <span>Edu Sync AI</span>
        </span>

        {/* Notification Bell with Dynamic Circulars Badge */}
        <button
          onClick={() => navigate('/communication/notices')}
          title="Institutional Notice Board & Circulars"
          className="relative p-2 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-all"
        >
          <Bell className="w-5 h-5" />
          {noticeCount > 0 ? (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white shadow-xs">
              {noticeCount > 9 ? '9+' : noticeCount}
            </span>
          ) : (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-slate-300 ring-2 ring-white"></span>
          )}
        </button>

        {/* User Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowDropdown(!showDropdown)}
            className="flex items-center gap-3 p-1 rounded-full hover:bg-slate-100 transition-all border border-slate-200/60"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-emerald-600 to-blue-600 text-white font-bold flex items-center justify-center text-xs shadow-xs">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="text-left hidden md:block pr-2">
              <p className="text-xs font-bold text-slate-800 leading-tight">{user?.name || 'Guest User'}</p>
              <p className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider">{user?.role || 'STUDENT'}</p>
            </div>
          </button>

          {showDropdown && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="px-4 py-2.5 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-900">{user?.name}</p>
                <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
              </div>
              <Link
                to="/profile"
                onClick={() => setShowDropdown(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-all"
              >
                <UserIcon className="w-4 h-4 text-slate-500" /> My Account
              </Link>
              <button
                onClick={onLogout}
                className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition-all text-left"
              >
                <LogOut className="w-4 h-4 text-rose-500" /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

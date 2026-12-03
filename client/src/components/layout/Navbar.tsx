import React, { useState, useEffect } from 'react';
import { Search, Bell, User as UserIcon, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { User } from '../../types';
import API from '../../services/api';

interface NavbarProps {
  user: User | null;
  onLogout: () => void;
  toggleSidebar?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ user, onLogout }) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const [noticeCount, setNoticeCount] = useState<number>(0);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchNoticeCount = async () => {
      try {
        const res = await API.get('/notices');
        setNoticeCount(res.data.count || res.data.notices?.length || 0);
      } catch (err) {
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

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-6 flex items-center justify-between shadow-xs">
      {/* Search Bar */}
      <div className="flex items-center gap-3">
        <div className="relative w-72 md:w-96">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search students, faculty, courses..."
            className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full bg-slate-100/80 border border-slate-200 focus:outline-none focus:border-blue-500 focus:bg-white focus:ring-3 focus:ring-blue-100 transition-all duration-200"
          />
        </div>
      </div>

      {/* Right Navbar Controls */}
      <div className="flex items-center gap-4">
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
              <a
                href="/profile"
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-all"
              >
                <UserIcon className="w-4 h-4 text-slate-500" /> My Account
              </a>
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

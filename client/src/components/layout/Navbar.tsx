import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Search, Bell, User as UserIcon, LogOut, X, ShieldAlert, CheckCheck, ArrowRight } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { User } from '../../types';
import API from '../../services/api';
import { getSeenAlertIds, markAlertIdsSeen } from '../../utils/notificationState';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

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

interface NavAlertItem {
  _id: string;
  title: string;
  subtitle: string;
  badge?: string;
  status?: string;
  isRead?: boolean;
  route?: string;
}

export const Navbar: React.FC<NavbarProps> = ({ user, onLogout }) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const [showAlertsDropdown, setShowAlertsDropdown] = useState(false);
  const [alerts, setAlerts] = useState<NavAlertItem[]>([]);
  const [noticeCount, setNoticeCount] = useState<number>(0);
  const [selectedNoticeTenant, setSelectedNoticeTenant] = useState(() =>
    localStorage.getItem('super_admin_institution_id') || ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResults | null>(null);
  const [searching, setSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const alertsBoxRef = useRef<HTMLDivElement>(null);
  const alertsRequestId = useRef(0);
  const alertsScope = useRef('');
  const navigate = useNavigate();
  const location = useLocation();

  const roleUpper = String(user?.role || '').toUpperCase();
  const isSuperAdmin = roleUpper === 'SUPER_ADMIN';
  const isApprovalManager = roleUpper === 'INSTITUTION_ADMIN' || roleUpper === 'PRINCIPAL';
  const userKey = user?._id || user?.email || user?.role || 'default';
  const noticesTargetRoute = isSuperAdmin
    ? '/super-admin/notices'
    : roleUpper === 'INSTITUTION_ADMIN'
      ? '/admin/communication'
      : '/communication/notices';

  const fetchAlertsAndCount = useCallback(async () => {
    if (!user) return;
    const currentRequest = ++alertsRequestId.current;
    const requestedTenant = isSuperAdmin
      ? localStorage.getItem('super_admin_institution_id') || ''
      : String(user.institutionId || '');
    const requestScope = isSuperAdmin
      ? `platform:${userKey}`
      : `campus:${userKey}:${user.institutionId || requestedTenant}`;
    if (alertsScope.current !== requestScope) {
      alertsScope.current = requestScope;
      setAlerts([]);
      setNoticeCount(0);
    }
    const isCurrentRequest = () =>
      currentRequest === alertsRequestId.current &&
      alertsScope.current === requestScope &&
      (isSuperAdmin
        ? requestedTenant === (localStorage.getItem('super_admin_institution_id') || '')
        : requestedTenant === String(user?.institutionId || ''));
    if (isSuperAdmin) {
      try {
        const res = await API.get('/platform-notices', {
          params: { direction: 'SCHOOL_TO_SUPER_ADMIN' },
        });
        const list: any[] = res.data?.notices || [];
        const mapped: NavAlertItem[] = list.map((n) => ({
          _id: String(n._id),
          title: n.title || 'School Platform Notice',
          subtitle: n.targetInstitutionName
            ? `${n.targetInstitutionName}${n.targetInstitutionCode ? ` (${n.targetInstitutionCode})` : ''}`
            : n.senderName || 'Institution',
          badge: n.category || 'ALERT',
          status: n.status || 'OPEN',
        }));
        if (!isCurrentRequest()) return;
        setAlerts(mapped);

        const isAlertsPageOpen =
          location.pathname.startsWith('/super-admin/notices') ||
          location.pathname.startsWith('/communication/platform-notices');
        const activeIds = mapped.filter((a) => a.status === 'OPEN').map((a) => a._id);

        if ((isAlertsPageOpen || showAlertsDropdown) && mapped.length > 0) {
          markAlertIdsSeen('platform', mapped.map((a) => a._id), userKey, false);
          setNoticeCount(0);
        } else {
          const seen = getSeenAlertIds('platform', userKey);
          setNoticeCount(activeIds.filter((id) => !seen.has(id)).length);
        }
      } catch {
        if (isCurrentRequest()) setNoticeCount(0);
      }
      return;
    }

    const requestHeaders = requestedTenant ? { 'X-Institution-Id': requestedTenant } : undefined;
    try {
      const [countRes, listRes, parentRes, usersRes, leavesRes, platformRes] = await Promise.allSettled([
        API.get('/notices/unread-count', { headers: requestHeaders }),
        API.get('/notices', { headers: requestHeaders }),
        isApprovalManager ? API.get('/admin/parent-approvals', { headers: requestHeaders }) : Promise.resolve(null),
        isApprovalManager ? API.get('/admin/users', { headers: requestHeaders }) : Promise.resolve(null),
        isApprovalManager ? API.get('/leaves', { headers: requestHeaders }) : Promise.resolve(null),
        isApprovalManager ? API.get('/platform-notices', { headers: requestHeaders }) : Promise.resolve(null),
      ]);
      if (!isCurrentRequest()) return;

      const approvalAlerts: NavAlertItem[] = [];
      let pendingApprovalCount = 0;

      if (isApprovalManager && parentRes.status === 'fulfilled' && parentRes.value) {
        const pendingParents: any[] = parentRes.value.data?.pending || [];
        pendingApprovalCount += pendingParents.length;
        pendingParents.slice(0, 4).forEach((p) => {
          approvalAlerts.push({
            _id: `parent-approval-${p._id}`,
            title: `Parent Approval: ${p.name}`,
            subtitle: p.requestedStudentName
              ? `Child: ${p.requestedStudentName}${p.requestedGrade ? ` (${p.requestedGrade})` : ''} • ${p.email}`
              : `${p.email} • Verify & link student`,
            badge: 'PARENT APPROVAL',
            status: 'PENDING',
            route: '/approvals/parents',
          });
        });
      }

      if (isApprovalManager && usersRes.status === 'fulfilled' && usersRes.value) {
        const allUsers: any[] = usersRes.value.data?.data || [];
        const pendingUsers = allUsers.filter(
          (u) =>
            u.accountApprovalStatus === 'PENDING' &&
            !['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PARENT'].includes(String(u.role || '').toUpperCase())
        );
        pendingApprovalCount += pendingUsers.length;
        pendingUsers.slice(0, 4).forEach((u) => {
          approvalAlerts.push({
            _id: `account-approval-${u._id}`,
            title: `${u.role} Account Approval: ${u.name}`,
            subtitle: `${u.email} • Awaiting institution approval`,
            badge: 'ACCOUNT APPROVAL',
            status: 'PENDING',
            route: '/admin/users',
          });
        });
      }

      if (isApprovalManager && leavesRes.status === 'fulfilled' && leavesRes.value) {
        const leavesList: any[] = leavesRes.value.data?.leaves || leavesRes.value.data?.data || [];
        const pendingLeaves = leavesList.filter((l) => l.status === 'PENDING_APPROVAL');
        pendingApprovalCount += pendingLeaves.length;
        pendingLeaves.slice(0, 3).forEach((l) => {
          approvalAlerts.push({
            _id: `leave-approval-${l._id}`,
            title: `Leave Request: ${l.applicantName || 'Member'}`,
            subtitle: `${l.applicantRole || ''} • ${l.leaveType || 'Leave'} (${l.fromDate || ''})`,
            badge: 'LEAVE REQUEST',
            status: 'PENDING',
            route: '/leave/requests',
          });
        });
      }

      const platformAlerts: NavAlertItem[] = [];
      let unseenPlatformOpenCount = 0;
      if (isApprovalManager && platformRes.status === 'fulfilled' && platformRes.value) {
        const pList: any[] = platformRes.value.data?.notices || [];
        const incomingFromSA = pList.filter(
          (n) => n.direction === 'SUPER_ADMIN_TO_SCHOOL' && !n.isDraft && n.status !== 'DRAFT'
        );
        const seenPlatform = getSeenAlertIds('platform', userKey);
        incomingFromSA.slice(0, 3).forEach((n) => {
          if (n.status === 'OPEN' && !seenPlatform.has(String(n._id))) {
            unseenPlatformOpenCount += 1;
          }
          platformAlerts.push({
            _id: `platform-sa-${n._id}`,
            title: `Super Admin: ${n.title}`,
            subtitle: `${n.category} • ${n.senderName || 'Platform Super Admin'}`,
            badge: 'PLATFORM ALERT',
            status: n.status || 'OPEN',
            route: '/communication/platform-notices',
          });
        });
      }

      const campusNoticeAlerts: NavAlertItem[] = [];
      if (listRes.status === 'fulfilled') {
        const items: any[] = listRes.value.data?.notices || [];
        items.forEach((n) => {
          campusNoticeAlerts.push({
            _id: String(n._id),
            title: n.title || 'Campus Circular',
            subtitle: `${n.audience || 'All Campus'} • ${n.author || 'Administration'}`,
            badge: n.priority || 'Normal',
            isRead: Boolean(n.isRead),
            route: noticesTargetRoute,
          });
        });
      }

      setAlerts([...approvalAlerts, ...platformAlerts, ...campusNoticeAlerts]);

      const unreadCampus =
        countRes.status === 'fulfilled' ? Number(countRes.value.data?.unreadCount) || 0 : 0;
      setNoticeCount(unreadCampus + pendingApprovalCount + unseenPlatformOpenCount);
    } catch {
      if (isCurrentRequest()) setNoticeCount(0);
    }
  }, [user, isSuperAdmin, isApprovalManager, userKey, location.pathname, showAlertsDropdown, selectedNoticeTenant, noticesTargetRoute]);

  useEffect(() => {
    const getSelectedTenant = () => localStorage.getItem('super_admin_institution_id') || '';
    const syncTenant = () => {
      const nextTenant = getSelectedTenant();
      setSelectedNoticeTenant((current) => (current === nextTenant ? current : nextTenant));
    };
    fetchAlertsAndCount();
    const refreshTenantAndCount = () => {
      syncTenant();
      fetchAlertsAndCount();
    };
    const interval = setInterval(refreshTenantAndCount, 45000);
    window.addEventListener('eduos_notices_updated', fetchAlertsAndCount);
    window.addEventListener('eduos_notice_reads_updated', fetchAlertsAndCount);
    window.addEventListener('eduos_platform_notices_updated', fetchAlertsAndCount);
    window.addEventListener('eduos_parent_approvals_changed', fetchAlertsAndCount);
    window.addEventListener('eduos_account_approvals_changed', fetchAlertsAndCount);
    window.addEventListener('eduos_tenant_changed', refreshTenantAndCount);
    window.addEventListener('storage', syncTenant);
    return () => {
      clearInterval(interval);
      window.removeEventListener('eduos_notices_updated', fetchAlertsAndCount);
      window.removeEventListener('eduos_notice_reads_updated', fetchAlertsAndCount);
      window.removeEventListener('eduos_platform_notices_updated', fetchAlertsAndCount);
      window.removeEventListener('eduos_parent_approvals_changed', fetchAlertsAndCount);
      window.removeEventListener('eduos_account_approvals_changed', fetchAlertsAndCount);
      window.removeEventListener('eduos_tenant_changed', refreshTenantAndCount);
      window.removeEventListener('storage', syncTenant);
    };
  }, [fetchAlertsAndCount]);

  useRealtimeSync(
    [
      'parent_approval_updated',
      'account_approval_updated',
      'leave_updated',
      'notice_updated',
      'platform_notice_updated',
      'transport_updated',
      'exam_updated',
      'visitor_updated',
      'health_updated',
      'gate_updated',
    ],
    () => {
      void fetchAlertsAndCount();
    }
  );

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchBoxRef.current && !searchBoxRef.current.contains(target)) {
        setShowSearchResults(false);
      }
      if (alertsBoxRef.current && !alertsBoxRef.current.contains(target)) {
        setShowAlertsDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const markVisibleAlertsRead = async () => {
    if (isSuperAdmin) {
      if (alerts.length > 0) {
        markAlertIdsSeen('platform', alerts.map((a) => a._id), userKey, false);
      }
      setNoticeCount(0);
      return;
    }
    const readTenant = isSuperAdmin
      ? localStorage.getItem('super_admin_institution_id') || ''
      : String(user?.institutionId || '');
    const readScope = `campus:${userKey}:${user?.institutionId || readTenant}`;
    try {
      const unreadCampusNoticeAlerts = alerts.filter(
        (alert) => !alert._id.startsWith('parent-approval-') && !alert._id.startsWith('account-approval-') && !alert._id.startsWith('leave-approval-') && !alert._id.startsWith('platform-sa-') && !alert.isRead
      );
      const platformAlertIds = alerts
        .filter((alert) => alert._id.startsWith('platform-sa-'))
        .map((alert) => alert._id.replace('platform-sa-', ''));
      if (platformAlertIds.length > 0) {
        markAlertIdsSeen('platform', platformAlertIds, userKey, false);
      }
      if (unreadCampusNoticeAlerts.length > 0) {
        await API.patch('/notices/read-all', {}, {
          headers: readTenant ? { 'X-Institution-Id': readTenant } : undefined,
        });
        const currentTenant = isSuperAdmin
          ? localStorage.getItem('super_admin_institution_id') || ''
          : String(user?.institutionId || '');
        if (alertsScope.current !== readScope || readTenant !== currentTenant) return;
        setAlerts((current) =>
          current.map((alert) =>
            unreadCampusNoticeAlerts.some((u) => u._id === alert._id)
              ? { ...alert, isRead: true }
              : alert
          )
        );
        window.dispatchEvent(new Event('eduos_notice_reads_updated'));
      }
      const remainingApprovals = alerts.filter(
        (alert) =>
          alert._id.startsWith('parent-approval-') ||
          alert._id.startsWith('account-approval-') ||
          alert._id.startsWith('leave-approval-')
      ).length;
      setNoticeCount(remainingApprovals);
    } catch {
      void fetchAlertsAndCount();
    }
  };

  const handleToggleAlertsDropdown = () => {
    const nextOpen = !showAlertsDropdown;
    setShowAlertsDropdown(nextOpen);
    setShowDropdown(false);
    if (nextOpen) {
      void markVisibleAlertsRead();
    }
  };

  useEffect(() => {
    if (isSuperAdmin) {
      setSearchResults(null);
      return;
    }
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
  }, [searchQuery, isSuperAdmin]);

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
      {/* Live Global Search Bar (Institution Scope Only) */}
      <div className="flex items-center gap-3 flex-1 max-w-md" ref={searchBoxRef}>
        {isSuperAdmin ? (
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-100 border border-slate-200/80 text-xs font-bold text-slate-700">
            <ShieldAlert className="w-3.5 h-3.5 text-emerald-600" />
            <span>Platform Super Admin Console • Multi-School Oversight</span>
          </div>
        ) : (
        <div className="relative w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => searchResults && setShowSearchResults(true)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search students, faculty, books, notices..."
            className="w-full pl-10 pr-8 py-2 text-xs font-medium rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#292D32] focus:outline-none focus:border-[#078653] focus:bg-white focus:ring-3 focus:ring-[#D1FAE5]/60 transition-all duration-200"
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
                      <span className="font-bold text-[#292D32]">{t.name}</span>
                      <span className="text-[10px] font-semibold text-[#078653]">Faculty • {t.department || 'Staff'}</span>
                    </button>
                  ))}
                  {searchResults!.books.map((b) => (
                    <button
                      key={`bk-${b._id}`}
                      type="button"
                      onClick={() => navigateAndClose('/library/books')}
                      className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center justify-between"
                    >
                      <span className="font-bold text-[#292D32]">{b.title}</span>
                      <span className="text-[10px] font-semibold text-[#64748B]">Book • {b.author}</span>
                    </button>
                  ))}
                  {searchResults!.notices.map((n) => (
                    <button
                      key={`nt-${n._id}`}
                      type="button"
                      onClick={() => navigateAndClose(noticesTargetRoute)}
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
                      onClick={() => navigateAndClose('/academics/classes')}
                      className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center justify-between"
                    >
                      <span className="font-bold text-slate-800">{d.name}</span>
                      <span className="text-[10px] font-semibold text-slate-600">Stream • {d.code || ''}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        )}
      </div>

      {/* Right Navbar Controls */}
      <div className="flex items-center gap-4 shrink-0">
        {/* Platform Edition Badge */}
        <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
          <img src="/logo.png?v=2" alt="Edu Sync AI" className="w-4 h-4 rounded-md object-contain bg-white" />
          <span>Edu Sync AI</span>
        </span>

        {/* Notification Bell with Role-Specific Alerts & Unread Auto-Clear */}
        <div className="relative" ref={alertsBoxRef}>
          <button
            type="button"
            onClick={handleToggleAlertsDropdown}
            title={isSuperAdmin ? 'Platform Super Admin Notice Alerts' : 'Institutional Notice Board & Circulars'}
            className={`relative p-2 rounded-full transition-all cursor-pointer ${
              showAlertsDropdown
                ? 'bg-emerald-50 text-emerald-700'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
            }`}
          >
            <Bell className="w-5 h-5" />
            {noticeCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white shadow-xs">
                {noticeCount > 9 ? '9+' : noticeCount}
              </span>
            )}
          </button>

          {showAlertsDropdown && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-emerald-400" />
                  <div>
                    <p className="text-xs font-black">
                      {isSuperAdmin ? 'Platform Notice Alerts' : 'Campus Circulars & Notices'}
                    </p>
                    <p className="text-[10px] text-slate-300">
                      {isSuperAdmin
                        ? 'School-to-Super-Admin alerts & billing messages'
                        : 'Recent institution announcements & updates'}
                    </p>
                  </div>
                </div>
                {alerts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void markVisibleAlertsRead()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-emerald-300 cursor-pointer"
                  >
                    <CheckCheck className="w-3 h-3" /> Cleared
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {alerts.length > 0 ? (
                  alerts.slice(0, 8).map((item) => (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => {
                        void markVisibleAlertsRead();
                        setShowAlertsDropdown(false);
                        navigate(item.route || noticesTargetRoute);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex flex-col gap-1 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                          {item.badge || 'NOTICE'}
                        </span>
                        {item.status && (
                          <span
                            className={`text-[10px] font-bold ${
                              item.status === 'OPEN' ? 'text-amber-700' : 'text-slate-400'
                            }`}
                          >
                            {item.status}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-900 line-clamp-1">{item.title}</p>
                      <p className="text-[11px] text-slate-500 line-clamp-1">{item.subtitle}</p>
                    </button>
                  ))
                ) : (
                  <div className="px-4 py-8 text-center text-xs text-slate-500 font-medium">
                    {isSuperAdmin ? 'No incoming school alerts right now.' : 'No campus notices published yet.'}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  void markVisibleAlertsRead();
                  setShowAlertsDropdown(false);
                  navigate(noticesTargetRoute);
                }}
                className="w-full px-4 py-2.5 bg-slate-50 hover:bg-slate-100 border-t border-slate-200/80 text-xs font-black text-emerald-700 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>{isSuperAdmin ? 'Open Platform Notice Board' : 'View All Campus Notices'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowDropdown(!showDropdown)}
            className="flex items-center gap-3 p-1 rounded-full hover:bg-slate-100 transition-all border border-slate-200/60"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#078653] to-[#292D32] text-white font-bold flex items-center justify-center text-xs shadow-xs">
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

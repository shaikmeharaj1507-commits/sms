import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Users,
  ShieldCheck,
  Search,
  Plus,
  KeyRound,
  CheckCircle2,
  X,
  FileSpreadsheet,
  FileDown,
  Check,
  Ban
} from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';
import { lookupStudentByRoll } from '../../utils/studentLookup';
import { exportInstitutionTablePdf } from '../../utils/exportUtils';

const ALL_ROLES = [
  'SUPER_ADMIN',
  'INSTITUTION_ADMIN',
  'PRINCIPAL',
  'TEACHER',
  'STUDENT',
  'PARENT',
  'ACCOUNTANT',
  'LIBRARIAN',
  'WARDEN',
  'TRANSPORT_MANAGER',
  'EXAM_CONTROLLER',
  'RECEPTIONIST',
  'NURSE',
  'SECURITY',
];

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  INSTITUTION_ADMIN: 'Institution Admin',
  PRINCIPAL: 'Principal',
  TEACHER: 'Teacher / Faculty',
  STUDENT: 'Student',
  PARENT: 'Parent / Guardian',
  ACCOUNTANT: 'Accountant',
  LIBRARIAN: 'Librarian',
  WARDEN: 'Hostel Warden',
  TRANSPORT_MANAGER: 'Transport & Fleet Ops (TRANSPORT_MANAGER)',
  EXAM_CONTROLLER: 'Exam Controller Desk (EXAM_CONTROLLER)',
  RECEPTIONIST: 'Front Desk & Reception (RECEPTIONIST)',
  NURSE: 'Campus Nurse Clinic (NURSE)',
  SECURITY: 'Gate Security Desk',
};

const formatRoleLabel = (role: string) => ROLE_LABELS[role] || role.replace(/_/g, ' ');

export const RoleUserManagementPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'STUDENT',
    phone: '',
  });

  const [passwordResetUser, setPasswordResetUser] = useState<any | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [roleChangeUser, setRoleChangeUser] = useState<any | null>(null);
  const [selectedNewRole, setSelectedNewRole] = useState('STUDENT');

  // Admin Parent Approval & Student Link state
  const [studentsList, setStudentsList] = useState<any[]>([]);
  const [approveParentUser, setApproveParentUser] = useState<any | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [parentLinkRoll, setParentLinkRoll] = useState('');
  const [approvingParent, setApprovingParent] = useState(false);
  const [parentApproveError, setParentApproveError] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const [userRes, stuRes] = await Promise.allSettled([
        API.get('/admin/users', {
          params: {
            role: roleFilter !== 'ALL' ? roleFilter : undefined,
            search: searchTerm || undefined,
          },
        }),
        API.get('/students'),
      ]);
      if (userRes.status === 'fulfilled') setUsers(userRes.value.data?.data || []);
      if (stuRes.status === 'fulfilled') setStudentsList(stuRes.value.data?.students || []);
    } catch (err) {
      console.error('Error fetching users:', err);
    } finally {
      setLoading(false);
    }
  };

  useRealtimeSync(['account_approval_updated', 'parent_approval_updated', 'student_updated'], () => {
    fetchUsers();
  });

  const handleParentLinkRollChange = async (val: string) => {
    setParentLinkRoll(val);
    const matched = await lookupStudentByRoll(val, studentsList);
    if (matched) {
      setSelectedStudentId(matched._id);
      if (!studentsList.some((s) => s._id === matched._id)) {
        setStudentsList((prev) => [matched, ...prev]);
      }
    }
  };

  const handleApproveParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveParentUser) return;
    setParentApproveError(null);
    setApprovingParent(true);
    try {
      const res = await API.put(`/admin/users/${approveParentUser._id}/approve-parent`, {
        ...(selectedStudentId ? { studentId: selectedStudentId } : {}),
        ...(parentLinkRoll.trim() ? { studentRoll: parentLinkRoll.trim() } : {}),
        approved: true,
        action: 'APPROVE',
      });
      triggerToast(res.data?.message || 'Parent approved and linked to student!');
      setApproveParentUser(null);
      setSelectedStudentId('');
      setParentLinkRoll('');
      localStorage.setItem('eduos_student_profile_sync_ts', String(Date.now()));
      window.dispatchEvent(new Event('eduos_student_profile_updated'));
      window.dispatchEvent(new Event('eduos_parent_approvals_changed'));
      fetchUsers();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || err.message || 'Failed to approve parent.';
      setParentApproveError(errMsg);
    } finally {
      setApprovingParent(false);
    }
  };

  const handleRevokeParentApproval = async (userObj: any) => {
    if (!window.confirm(`Revoke student access approval for parent ${userObj.name}?`)) return;
    try {
      const res = await API.put(`/admin/users/${userObj._id}/approve-parent`, { approved: false });
      triggerToast(res.data?.message || 'Parent approval revoked.');
      window.dispatchEvent(new Event('eduos_parent_approvals_changed'));
      fetchUsers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to revoke parent approval.');
    }
  };

  const handleReviewAccount = async (userObj: any, action: 'APPROVE' | 'REJECT') => {
    const prompt = action === 'REJECT' ? window.prompt('Optional reason for rejecting this account:') : '';
    if (action === 'REJECT' && prompt === null) return;
    try {
      const res = await API.put(`/admin/users/${userObj._id}/account-approval`, {
        action,
        remark: prompt || '',
      });
      triggerToast(res.data?.message || `Account ${action.toLowerCase()}d.`);
      window.dispatchEvent(new Event('eduos_account_approvals_changed'));
      fetchUsers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to review account request.');
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchUsers();
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/admin/users', newUser);
      if (res.data.success) {
        triggerToast(res.data.message || 'User created successfully!');
        setShowCreateModal(false);
        setNewUser({ name: '', email: '', password: '', role: 'STUDENT', phone: '' });
        fetchUsers();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create user.');
    }
  };

  const handleToggleStatus = async (user: any) => {
    try {
      const res = await API.put(`/admin/users/${user._id}/status`);
      if (res.data.success) {
        triggerToast(res.data.message);
        fetchUsers();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to toggle status.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordResetUser) return;
    try {
      const res = await API.put(`/admin/users/${passwordResetUser._id}/reset-password`, {
        newPassword,
      });
      if (res.data.success) {
        triggerToast(`Password reset successfully for ${passwordResetUser.name}!`);
        setPasswordResetUser(null);
        setNewPassword('');
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to reset password.');
    }
  };

  const handleChangeRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleChangeUser) return;
    try {
      const res = await API.put(`/admin/users/${roleChangeUser._id}/role`, {
        role: selectedNewRole,
      });
      if (res.data.success) {
        triggerToast(`Role updated to ${selectedNewRole} for ${roleChangeUser.name}!`);
        setRoleChangeUser(null);
        fetchUsers();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update role.');
    }
  };

  const exportUsersCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Name,Email,Role,Status,Phone\n' +
      users.map((u) => `"${u.name}","${u.email}","${u.role}","${u.isActive !== false ? 'Active' : 'Suspended'}","${u.phone || ''}"`).join('\n');
    const encoded = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encoded);
    link.setAttribute('download', 'Institutional_Users_Roster.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast('Users roster exported successfully!');
  };

  const exportUsersPDF = () => {
    exportInstitutionTablePdf({
      filename: 'Role_User_Directory',
      title: 'ROLE & USER MANAGEMENT DIRECTORY',
      subtitle: `Role Filter: ${roleFilter === 'ALL' ? 'All Roles' : formatRoleLabel(roleFilter)} | Accounts: ${users.length}`,
      columns: [
        { header: 'Name', width: 38, align: 'left', bold: true },
        { header: 'Email Address', width: 52, align: 'left' },
        { header: 'Role', width: 40, align: 'left', bold: true },
        { header: 'Phone', width: 28, align: 'left' },
        { header: 'Status', width: 24, align: 'center' },
      ],
      rows: users.map((u) => [
        u.name || '—',
        u.email || '—',
        formatRoleLabel(u.role),
        u.phone || '—',
        u.isActive !== false ? 'Active' : 'Suspended',
      ]),
      emptyMessage: 'No user accounts match the current filter.',
    });
    triggerToast('Role & User Management PDF downloaded!');
  };

  const studentCount = users.filter((u) => u.role === 'STUDENT').length;
  const facultyCount = users.filter((u) => u.role === 'TEACHER').length;
  const adminOpsCount = users.filter((u) => ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN', 'TRANSPORT_MANAGER', 'EXAM_CONTROLLER', 'RECEPTIONIST', 'NURSE', 'SECURITY'].includes(u.role)).length;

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
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Role & User Management</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Institutional authentication accounts, granular RBAC permissions, and access credentials
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PillButton variant="outline" size="sm" icon={<FileDown className="w-4 h-4" />} onClick={exportUsersPDF}>
            Export PDF
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<FileSpreadsheet className="w-4 h-4" />} onClick={exportUsersCSV}>
            Export CSV
          </PillButton>
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowCreateModal(true)}>
            Create New User
          </PillButton>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total User Accounts</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{users.length}</h3>
              <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 inline-block">Registered in Directory</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <Users className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Student Logins</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{studentCount}</h3>
              <span className="text-[11px] font-semibold text-[#078653] mt-0.5 inline-block">Active Enrolled</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] flex items-center justify-center text-[#078653]">
              <Users className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Faculty & Staff</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{facultyCount}</h3>
              <span className="text-[11px] font-semibold text-[#292D32] mt-0.5 inline-block">Teaching Staff</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#F1F5F9] flex items-center justify-center text-[#292D32]">
              <ShieldCheck className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Admin & Operations</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{adminOpsCount}</h3>
              <span className="text-[11px] font-semibold text-amber-600 mt-0.5 inline-block">Privileged Accounts</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
              <ShieldCheck className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>
      </div>

      {/* Filter and Search Bar */}
      <ElevatedCard hoverable={false} className="p-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search user by name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-slate-50"
            />
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-4 py-2 text-xs font-bold rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
            >
              <option value="ALL">All Roles ({ALL_ROLES.length})</option>
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {formatRoleLabel(r)}
                </option>
              ))}
            </select>
            <PillButton type="submit" variant="green" size="sm">
              Filter
            </PillButton>
          </div>
        </form>
      </ElevatedCard>

      {/* Users Table */}
      <ElevatedCard title="User Directory & Access Controls" subtitle="All authentication principals registered in MongoDB">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="text-center py-10 text-xs text-slate-500">Loading user records...</div>
          ) : users.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500">No matching user accounts found.</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50">
                  <th className="py-3 px-4 rounded-l-xl">User Name</th>
                  <th className="py-3 px-4">Email Address</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right rounded-r-xl">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {users.map((user) => (
                  <tr key={user._id} className="hover:bg-slate-50/80 transition-all">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{user.name}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-600">{user.email}</td>
                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800">
                        {formatRoleLabel(user.role)}
                      </span>
                      {user.role === 'PARENT' && (
                        <span className="block text-[10px] font-semibold mt-1">
                          {user.parentApproved && user.linkedStudentId ? (
                            <span className="text-emerald-700">
                              Child: {user.linkedStudentId.name} (Roll {user.linkedStudentId.rollNo})
                            </span>
                          ) : (
                            <span className="text-amber-700">Pending Student Link Approval</span>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={user.accountApprovalStatus === 'PENDING' ? 'amber' : user.accountApprovalStatus === 'REJECTED' || user.isActive === false ? 'red' : 'green'}>
                        {user.accountApprovalStatus === 'PENDING'
                          ? 'Awaiting Approval'
                          : user.accountApprovalStatus === 'REJECTED'
                          ? 'Request Rejected'
                          : user.isActive !== false ? 'Active' : 'Suspended'}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {currentUser?.role === 'INSTITUTION_ADMIN' && ['PENDING', 'REJECTED'].includes(user.accountApprovalStatus) && user.role !== 'PARENT' && (
                          <>
                            <button
                              onClick={() => handleReviewAccount(user, 'APPROVE')}
                              title="Approve account for this institution"
                              className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 transition-colors"
                            >
                              Approve
                            </button>
                            {user.accountApprovalStatus === 'PENDING' && (
                              <button
                                onClick={() => handleReviewAccount(user, 'REJECT')}
                                title="Reject account request"
                                className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-800 transition-colors"
                              >
                                Reject
                              </button>
                            )}
                          </>
                        )}
                        {user.role === 'PARENT' && (
                          <button
                            onClick={() => {
                              setParentApproveError(null);
                              setApproveParentUser(user);
                              const autoSuggested =
                                user.linkedStudentId?._id ||
                                studentsList.find(
                                  (s) =>
                                    s.parentEmail &&
                                    String(s.parentEmail).toLowerCase().trim() ===
                                      String(user.email || '').toLowerCase().trim()
                                )?._id ||
                                '';
                              const matchedObj = studentsList.find((s) => s._id === autoSuggested);
                              setSelectedStudentId(autoSuggested);
                              setParentLinkRoll(user.linkedStudentId?.rollNo || matchedObj?.rollNo || '');
                            }}
                            title="Approve Parent & Link Student"
                            className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 transition-colors cursor-pointer"
                          >
                            {user.parentApproved && user.linkedStudentId ? 'Change Child' : 'Approve & Link'}
                          </button>
                        )}
                        {user.role === 'PARENT' && user.parentApproved && user.linkedStudentId && (
                          <button
                            onClick={() => handleRevokeParentApproval(user)}
                            title="Revoke Parent Student Access"
                            className="px-2 py-1 text-[11px] font-bold rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-700 transition-colors"
                          >
                            Revoke
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setRoleChangeUser(user);
                            setSelectedNewRole(user.role);
                          }}
                          title="Change Role"
                          className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 transition-colors"
                        >
                          Role
                        </button>
                        <button
                          onClick={() => {
                            setPasswordResetUser(user);
                            setNewPassword('');
                          }}
                          title="Reset Password"
                          className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition-colors"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(user)}
                          title={user.isActive !== false ? 'Suspend User' : 'Activate User'}
                          className={`p-1.5 rounded-lg transition-colors ${
                            user.isActive !== false
                              ? 'text-amber-600 hover:bg-amber-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          {user.isActive !== false ? <Ban className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </ElevatedCard>

      {/* Modal: Create User */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Create New User Account</h3>
              <button onClick={() => setShowCreateModal(false)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Chandra"
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. ramesh@institution.edu"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Initial Password</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  placeholder="Minimum 6 characters"
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Institutional Role</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {formatRoleLabel(r)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Phone Number (Optional)</label>
                <input
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={newUser.phone}
                  onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Create User Account
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Reset Password */}
      {passwordResetUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900">Reset Password</h3>
              <button onClick={() => setPasswordResetUser(null)} className="p-1 text-slate-400 hover:text-slate-600 rounded-full">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleResetPassword} className="space-y-4 mt-4 text-xs">
              <p className="text-slate-600">
                Resetting authentication credentials for <strong className="text-slate-900">{passwordResetUser.name}</strong> ({passwordResetUser.email}).
              </p>
              <div>
                <label className="block font-bold text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setPasswordResetUser(null)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Update Password
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Change Role */}
      {roleChangeUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900">Assign Institutional Role</h3>
              <button onClick={() => setRoleChangeUser(null)} className="p-1 text-slate-400 hover:text-slate-600 rounded-full">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleChangeRole} className="space-y-4 mt-4 text-xs">
              <p className="text-slate-600">
                Modify role permissions for <strong className="text-slate-900">{roleChangeUser.name}</strong>.
              </p>
              <div>
                <label className="block font-bold text-slate-700 mb-1">New Role</label>
                <select
                  value={selectedNewRole}
                  onChange={(e) => setSelectedNewRole(e.target.value)}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {formatRoleLabel(r)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setRoleChangeUser(null)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Save Role
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Approve Parent & Link Specific Student */}
      {approveParentUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900">Approve Parent &amp; Link Student</h3>
              <button onClick={() => setApproveParentUser(null)} className="p-1 text-slate-400 hover:text-slate-600 rounded-full">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleApproveParent} className="space-y-4 mt-4 text-xs">
              <p className="text-slate-600">
                Approve <strong className="text-slate-900">{approveParentUser.name}</strong> ({approveParentUser.email}) to view <strong>only</strong> their selected child&apos;s records:
              </p>
              {parentApproveError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold">
                  {parentApproveError}
                </div>
              )}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Lookup by Student Roll Number (Optional)</label>
                <input
                  type="text"
                  placeholder="Enter roll number to auto-select child..."
                  value={parentLinkRoll}
                  onChange={(e) => void handleParentLinkRollChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Enrolled Student (Optional if approving directly)</label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedStudentId(id);
                    const matched = studentsList.find((s) => s._id === id);
                    if (matched?.rollNo) setParentLinkRoll(matched.rollNo);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="">
                    {studentsList.length === 0
                      ? 'No enrolled students yet (approve portal access directly)'
                      : '-- Choose Student by Roll No & Name --'}
                  </option>
                  {studentsList.map((s) => (
                    <option key={s._id} value={s._id}>
                      Roll {s.rollNo || s.studentId || 'N/A'} — {s.name} ({s.gradeClass}{s.section ? `-${s.section}` : ''}) [{s.studentType || 'Day Scholar'}]
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setApproveParentUser(null)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={approvingParent}>
                  {approvingParent ? 'Approving...' : selectedStudentId ? 'Approve & Link Child' : 'Approve Parent Access'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

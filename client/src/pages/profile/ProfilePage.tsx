import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  User,
  Mail,
  Phone,
  Shield,
  Key,
  Save,
  CheckCircle2,
  Building2,
  Sparkles
} from 'lucide-react';
import API from '../../services/api';

export const ProfilePage: React.FC = () => {
  const { user, updateUser } = useAuth();
  const isStudent = user?.role === 'STUDENT';
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Student specific fields
  const [gradeClass, setGradeClass] = useState('');
  const [section, setSection] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [parentName, setParentName] = useState('');
  const [address, setAddress] = useState('');
  const [studentId, setStudentId] = useState('');
  const [institutionName, setInstitutionName] = useState('Campus Institution');

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [profileError, setProfileError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    API.get('/admin/settings')
      .then((res) => {
        if (res.data?.data?.institutionName) {
          setInstitutionName(res.data.data.institutionName);
        }
      })
      .catch(() => {});

    if (user?.role === 'STUDENT') {
      API.get('/students/me')
        .then((res) => {
          const s = res.data.student;
          if (s) {
            setName(s.name || user.name || '');
            setPhone(s.phone || user.phone || '');
            setGradeClass(s.gradeClass || '');
            setSection(s.section || '');
            setRollNo(s.rollNo || '');
            setParentName(s.parentName === 'Not specified' ? '' : s.parentName || '');
            setAddress(s.address || '');
            setStudentId(s.studentId || '');
          }
        })
        .catch(() => {});
    }
  }, [user]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isStudent) return;
    setSavingProfile(true);
    setProfileSuccess('');
    setProfileError('');

    try {
      await API.put('/auth/profile', { name, phone });

      setProfileSuccess('Profile details saved successfully!');
      updateUser({ name, phone });
    } catch (err: any) {
      setProfileError(err.response?.data?.message || 'Failed to update profile details.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    setPasswordSuccess('');
    setPasswordError('');

    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      setSavingPassword(false);
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      setSavingPassword(false);
      return;
    }

    try {
      await API.put('/auth/profile', { currentPassword, newPassword });
      setPasswordSuccess('Account password successfully changed.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPasswordError(err.response?.data?.message || 'Failed to change password. Verify your current password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">Account & Profile Settings</h1>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            {isStudent
              ? 'View your verified personal identity, institutional records, and security credentials'
              : 'Manage your personal identity, academic records, and security credentials'}
          </p>
        </div>

        <Badge variant="green" size="md">
          <Sparkles className="w-3.5 h-3.5 mr-1 text-emerald-600" />
          Active Session
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Profile Card */}
        <div className="lg:col-span-1 space-y-6">
          <ElevatedCard hoverable={false} className="text-center p-6">
            <div className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-emerald-600 to-[#292D32] text-white font-black text-3xl flex items-center justify-center mx-auto shadow-xl shadow-emerald-500/20 mb-4">
              {name ? name.charAt(0).toUpperCase() : user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>

            <h2 className="text-lg font-black text-slate-900">{name || user?.name || 'Member'}</h2>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">{user?.email}</p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Badge variant="blue" size="sm">{user?.role || 'STUDENT'}</Badge>
              <Badge variant="green" size="sm">Active User</Badge>
              {studentId && <Badge variant="neutral" size="sm">{studentId}</Badge>}
            </div>

            <div className="mt-6 pt-6 border-t border-slate-100 space-y-3 text-left text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span className="flex items-center gap-2 font-medium">
                  <Building2 className="w-4 h-4 text-emerald-600" /> Institution:
                </span>
                <span className="font-bold text-slate-800">{institutionName}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="flex items-center gap-2 font-medium">
                  <Shield className="w-4 h-4 text-[#078653]" /> Account:
                </span>
                <span className="font-bold text-emerald-700">Verified Active</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Status:
                </span>
                <span className="font-bold text-slate-800">Verified</span>
              </div>
            </div>
          </ElevatedCard>
        </div>

        {/* Right Column: Edit Forms */}
        <div className="lg:col-span-2 space-y-6">
          {/* General Information */}
          <ElevatedCard hoverable={false}>
            <div className="flex items-center gap-2.5 pb-4 mb-4 border-b border-slate-100">
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                <User className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Personal & Academic Details</h3>
                <p className="text-xs text-slate-500">
                  {isStudent
                    ? 'Verified institutional record (read-only for students; managed by school administration)'
                    : 'Update your information saved directly in your account'}
                </p>
              </div>
            </div>

            {isStudent ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Full Name</span>
                  <span className="font-bold text-slate-900 mt-0.5 block">{name || user?.name || 'N/A'}</span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Phone Number</span>
                  <span className="font-semibold text-slate-800 mt-0.5 block">{phone || 'Not added'}</span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Class / Grade</span>
                  <span className="font-bold text-slate-900 mt-0.5 block">{gradeClass || 'Not assigned'}</span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Section</span>
                  <span className="font-bold text-slate-900 mt-0.5 block">{section || 'Not assigned'}</span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Roll Number</span>
                  <span className="font-bold text-slate-900 mt-0.5 block">{rollNo || 'N/A'}</span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Parent / Guardian Name</span>
                  <span className="font-semibold text-slate-800 mt-0.5 block">{parentName || 'Not added'}</span>
                </div>
                <div className="sm:col-span-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Residential Address</span>
                  <span className="font-semibold text-slate-800 mt-0.5 block">{address || 'Not added'}</span>
                </div>
                <div className="sm:col-span-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Email Address</span>
                  <span className="font-semibold text-slate-800 mt-0.5 block">{user?.email || 'N/A'}</span>
                </div>
              </div>
            ) : (
              <>
                {profileSuccess && (
                  <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {profileSuccess}
                  </div>
                )}
                {profileError && (
                  <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                    {profileError}
                  </div>
                )}

                <form onSubmit={handleUpdateProfile} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Full Name</label>
                      <div className="relative">
                        <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          required
                          className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Phone Number</label>
                      <div className="relative">
                        <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="text"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 ..."
                          className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Email Address (Read Only)</label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="email"
                        value={user?.email || ''}
                        disabled
                        className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <PillButton
                      type="submit"
                      variant="green"
                      size="sm"
                      disabled={savingProfile}
                      icon={<Save className="w-4 h-4" />}
                    >
                      {savingProfile ? 'Saving Changes...' : 'Save Profile Details'}
                    </PillButton>
                  </div>
                </form>
              </>
            )}
          </ElevatedCard>

          {/* Security & Password */}
          <ElevatedCard hoverable={false}>
            <div className="flex items-center gap-2.5 pb-4 mb-4 border-b border-slate-100">
              <div className="p-2 rounded-xl bg-[#ECFDF5] text-[#078653]">
                <Key className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Security & Password</h3>
                <p className="text-xs text-slate-500">Change your portal login credentials securely</p>
              </div>
            </div>

            {passwordSuccess && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {passwordSuccess}
              </div>
            )}
            {passwordError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {passwordError}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Current Password</label>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full px-4 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-[#078653] bg-white"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">New Password</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    required
                    className="w-full px-4 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-[#078653] bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Confirm New Password</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-type new password"
                    required
                    className="w-full px-4 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-[#078653] bg-white"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <PillButton
                  type="submit"
                  variant="blue"
                  size="sm"
                  disabled={savingPassword}
                  icon={<Save className="w-4 h-4" />}
                >
                  {savingPassword ? 'Updating Password...' : 'Update Password'}
                </PillButton>
              </div>
            </form>
          </ElevatedCard>
        </div>
      </div>
    </div>
  );
};

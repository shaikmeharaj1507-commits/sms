import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import { ArrowLeft, Phone, Mail, Loader2, AlertCircle, Edit3, Save, X, CheckCircle2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import API from '../../services/api';

export const StudentProfilePage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'academics' | 'fees'>('overview');
  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    gradeClass: '',
    section: '',
    rollNo: '',
    parentName: '',
    address: '',
    studentType: 'Day Scholar',
    busRoute: '',
    hostelBlock: '',
    hostelRoom: '',
    status: 'Active',
  });

  const populateEditForm = (s: any) => {
    if (!s) return;
    setEditForm({
      name: s.name || '',
      email: s.email || '',
      phone: s.phone || '',
      gradeClass: s.gradeClass || 'Grade 10',
      section: s.section || 'A',
      rollNo: s.rollNo || '',
      parentName: s.parentName || '',
      address: s.address || '',
      studentType: s.studentType || 'Day Scholar',
      busRoute: s.busRoute || 'Route 4 — City Center to Main Campus',
      hostelBlock: s.hostelBlock || 'Tagore Boys Hostel (Block A)',
      hostelRoom: s.hostelRoom || 'Room 204',
      status: s.status || 'Active',
    });
  };

  useEffect(() => {
    const fetchStudent = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await API.get(`/students/${id}`);
        setStudent(res.data.student);
        populateEditForm(res.data.student);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Failed to load student details.');
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchStudent();
    }
  }, [id]);

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess('');
    try {
      const res = await API.put(`/students/${id}`, editForm);
      setStudent(res.data.student);
      populateEditForm(res.data.student);
      setIsEditing(false);
      setSaveSuccess('Student details updated successfully!');

      if (res.data?.student) {
        const s = res.data.student;
        if (s.studentType) {
          localStorage.setItem('eduos_student_type', s.studentType);
          window.dispatchEvent(
            new CustomEvent('eduos_student_type_changed', { detail: { studentType: s.studentType } })
          );
        }
        localStorage.setItem('eduos_student_profile', JSON.stringify(s));
        window.dispatchEvent(
          new CustomEvent('eduos_student_profile_updated', { detail: { student: s } })
        );
      }

      setTimeout(() => setSaveSuccess(''), 4000);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update student profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
        <p className="text-xs font-bold text-slate-500">Loading student profile...</p>
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="space-y-6">
        <button
          onClick={() => navigate('/students')}
          className="p-2 rounded-full hover:bg-slate-100 text-slate-600 transition-all cursor-pointer flex items-center gap-2 text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Students
        </button>
        <div className="p-8 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-2">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <h3 className="text-sm font-bold text-rose-900">{error || 'Student record not found.'}</h3>
        </div>
      </div>
    );
  }

  const studentDisplay = {
    id: student.studentId || student._id,
    name: student.name,
    rollNo: student.rollNo || 'N/A',
    grade: `${student.gradeClass || ''}${student.section ? ` - ${student.section}` : ''}`,
    email: student.email,
    parentName: student.parentName || 'N/A',
    phone: student.phone || 'N/A',
    attendancePercent: `${student.attendancePercent || 96.0}%`,
    gpa: '3.9 / 4.0',
    status: student.status || 'Active',
    address: student.address || 'Not specified',
    studentType: student.studentType || 'Day Scholar',
    busRoute: student.busRoute || 'Route 4 — City Center to Main Campus',
    hostelBlock: student.hostelBlock || 'Tagore Boys Hostel (Block A)',
    hostelRoom: student.hostelRoom || 'Room 204',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/students')}
            className="p-2 rounded-full hover:bg-slate-100 text-slate-600 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">{studentDisplay.name}</h1>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">ID: {studentDisplay.id} • {studentDisplay.grade} • Roll No: {studentDisplay.rollNo}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <PillButton
            variant={isEditing ? 'outline' : 'green'}
            size="sm"
            icon={isEditing ? <X className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
            onClick={() => setIsEditing(!isEditing)}
          >
            {isEditing ? 'Cancel Editing' : 'Edit Student Profile'}
          </PillButton>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      <ElevatedCard hoverable={false} className="p-6 bg-gradient-to-r from-emerald-900 via-slate-900 to-blue-950 text-white">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-400 to-blue-400 text-slate-950 font-black text-2xl flex items-center justify-center shadow-lg">
              {studentDisplay.name.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">{studentDisplay.name}</h2>
                <Badge variant="green">{studentDisplay.status}</Badge>
              </div>
              <p className="text-xs text-slate-300 mt-1 flex items-center gap-3">
                <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {studentDisplay.email}</span>
                <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {studentDisplay.phone}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6 border-t md:border-t-0 md:border-l border-white/10 pt-4 md:pt-0 md:pl-6">
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Attendance</p>
              <p className="text-xl font-black text-emerald-400">{studentDisplay.attendancePercent}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Academic GPA</p>
              <p className="text-xl font-black text-blue-400">{studentDisplay.gpa}</p>
            </div>
          </div>
        </div>
      </ElevatedCard>

      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        {(['overview', 'attendance', 'academics', 'fees'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-xs font-bold rounded-full capitalize transition-all cursor-pointer ${
              activeTab === tab
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {isEditing ? (
        <ElevatedCard title="Edit Student Profile Details" subtitle="Update student academic, contact, and enrollment records">
          <form onSubmit={handleSaveStudent} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Student Name</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Student Login Email</label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Class / Grade</label>
                <input
                  type="text"
                  required
                  value={editForm.gradeClass}
                  onChange={(e) => setEditForm({ ...editForm, gradeClass: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Section</label>
                <input
                  type="text"
                  value={editForm.section}
                  onChange={(e) => setEditForm({ ...editForm, section: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Roll Number</label>
                <input
                  type="text"
                  value={editForm.rollNo}
                  onChange={(e) => setEditForm({ ...editForm, rollNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Parent / Guardian Name</label>
                <input
                  type="text"
                  value={editForm.parentName}
                  onChange={(e) => setEditForm({ ...editForm, parentName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Enrollment Category</label>
                <select
                  value={editForm.studentType}
                  onChange={(e) => setEditForm({ ...editForm, studentType: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                >
                  <option value="Day Scholar">Day Scholar</option>
                  <option value="Hostel">Hostel Resident</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Enrollment Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                >
                  <option value="Active">Active</option>
                  <option value="Warning">Warning</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="sm:col-span-2 md:col-span-3">
                <label className="block font-bold text-slate-700 mb-1">Residential Address</label>
                <input
                  type="text"
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              {editForm.studentType === 'Day Scholar' ? (
                <div className="sm:col-span-2 md:col-span-3">
                  <label className="block font-bold text-slate-700 mb-1">Allocated Bus Route</label>
                  <input
                    type="text"
                    value={editForm.busRoute}
                    onChange={(e) => setEditForm({ ...editForm, busRoute: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Hostel Block</label>
                    <input
                      type="text"
                      value={editForm.hostelBlock}
                      onChange={(e) => setEditForm({ ...editForm, hostelBlock: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Hostel Room</label>
                    <input
                      type="text"
                      value={editForm.hostelRoom}
                      onChange={(e) => setEditForm({ ...editForm, hostelRoom: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setIsEditing(false)}>
                Cancel
              </PillButton>
              <PillButton type="submit" variant="green" size="sm" disabled={saving} icon={<Save className="w-4 h-4" />}>
                {saving ? 'Saving...' : 'Save Changes'}
              </PillButton>
            </div>
          </form>
        </ElevatedCard>
      ) : activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <ElevatedCard title="Personal Details">
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100"><span className="text-slate-500 font-bold">Full Name</span><span className="font-semibold text-slate-800">{studentDisplay.name}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100"><span className="text-slate-500 font-bold">Student ID</span><span className="font-semibold text-slate-800">{studentDisplay.id}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100"><span className="text-slate-500 font-bold">Class Section</span><span className="font-semibold text-slate-800">{studentDisplay.grade}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100"><span className="text-slate-500 font-bold">Roll Number</span><span className="font-semibold text-slate-800">{studentDisplay.rollNo}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100"><span className="text-slate-500 font-bold">Enrollment Type</span><span className="font-bold text-emerald-700">{studentDisplay.studentType}</span></div>
              {studentDisplay.studentType === 'Hostel' ? (
                <div className="flex justify-between py-1.5 border-b border-slate-100"><span className="text-slate-500 font-bold">Hostel Residency</span><span className="font-semibold text-purple-700">{studentDisplay.hostelBlock} • {studentDisplay.hostelRoom}</span></div>
              ) : (
                <div className="flex justify-between py-1.5 border-b border-slate-100"><span className="text-slate-500 font-bold">Bus Commute</span><span className="font-semibold text-amber-700">{studentDisplay.busRoute}</span></div>
              )}
              <div className="flex justify-between py-1.5"><span className="text-slate-500 font-bold">Residential Address</span><span className="font-semibold text-slate-800 text-right">{studentDisplay.address}</span></div>
            </div>
          </ElevatedCard>

          <ElevatedCard title="Guardian Information">
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100"><span className="text-slate-500 font-bold">Primary Guardian</span><span className="font-semibold text-slate-800">{studentDisplay.parentName}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100"><span className="text-slate-500 font-bold">Contact Phone</span><span className="font-semibold text-slate-800">{studentDisplay.phone}</span></div>
            </div>
          </ElevatedCard>
        </div>
      )}
    </div>
  );
};

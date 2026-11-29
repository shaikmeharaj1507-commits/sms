import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  GraduationCap,
  User,
  Mail,
  Phone,
  Building,
  ArrowLeft,
  Save,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';

export const FacultyRegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [designation, setDesignation] = useState('Senior Faculty');
  const [status, setStatus] = useState('Active');
  const [assignedClassesInput, setAssignedClassesInput] = useState('Grade 10-A, Grade 11-Science');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const departments = [
    'Mathematics',
    'Computer Science',
    'Physics',
    'Chemistry',
    'Biology',
    'English Literature',
    'Social Sciences',
    'Commerce & Economics',
    'Physical Education',
  ];

  const designations = [
    'Head of Department (HOD)',
    'Senior Professor',
    'Professor',
    'Associate Professor',
    'Assistant Professor',
    'Senior Faculty',
    'Lecturer',
    'Lab Instructor',
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const assignedClasses = assignedClassesInput
      .split(',')
      .map(c => c.trim())
      .filter(Boolean);

    try {
      await API.post('/teachers', {
        name,
        email,
        phone,
        department,
        designation,
        status,
        assignedClasses,
      });

      setSuccess(true);
      setTimeout(() => {
        navigate('/faculty');
      }, 1200);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to onboard faculty member.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            onClick={() => navigate('/faculty')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 mb-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Faculty Directory
          </button>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Onboard Faculty Member</h1>
          <p className="text-xs font-semibold text-slate-500 mt-0.5">
            Register teacher identity, department affiliation, and assigned class loads
          </p>
        </div>
      </div>

      <ElevatedCard hoverable={false}>
        {success && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            Faculty member successfully registered! Redirecting to directory...
          </div>
        )}

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-600" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Full Legal Name</label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="e.g. Dr. Sunita Rao"
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Institutional Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="e.g. sunita.rao@apexacademy.edu"
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Department</label>
              <div className="relative">
                <Building className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                >
                  {departments.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Designation</label>
              <div className="relative">
                <GraduationCap className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <select
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                >
                  {designations.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Direct Phone</label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98111 00000"
                  className="w-full pl-10 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Operational Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
              >
                <option value="Active">Active Duty</option>
                <option value="On Leave">On Leave</option>
                <option value="Sabbatical">Sabbatical</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Assigned Classes / Batches (Comma Separated)
            </label>
            <input
              type="text"
              value={assignedClassesInput}
              onChange={(e) => setAssignedClassesInput(e.target.value)}
              placeholder="Grade 10-A, Grade 11-Science, Grade 12-A"
              className="w-full px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
            />
            <p className="text-[11px] text-slate-400 mt-1">Specify which sections this faculty member instructs.</p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <PillButton
              type="button"
              variant="outline"
              size="md"
              onClick={() => navigate('/faculty')}
            >
              Cancel
            </PillButton>
            <PillButton
              type="submit"
              variant="green"
              size="md"
              disabled={loading}
              icon={<Save className="w-4 h-4" />}
            >
              {loading ? 'Registering Faculty...' : 'Save & Onboard Faculty'}
            </PillButton>
          </div>
        </form>
      </ElevatedCard>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  ArrowLeft,
  Save,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getAllowedGradesForRange, getGradeRangeMeta } from '../../utils/gradeConfig';

export const AdmissionsApplicationFormPage: React.FC = () => {
  const navigate = useNavigate();
  const { institution } = useAuth();
  const gradeRangeMeta = getGradeRangeMeta(institution?.gradeRange);
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);

  const [applicantName, setApplicantName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('Male');
  const [applyingForGrade, setApplyingForGrade] = useState(allowedGrades[0] || 'Grade 1');
  const [classOptions, setClassOptions] = useState<string[]>(allowedGrades);
  const [previousSchool, setPreviousSchool] = useState('');
  const [previousMarks, setPreviousMarks] = useState('');

  useEffect(() => {
    setClassOptions(allowedGrades);
    API.get('/academics/classes')
      .then((res) => {
        const apiAllowed = res.data?.allowedGrades;
        if (Array.isArray(apiAllowed) && apiAllowed.length > 0) {
          setClassOptions(apiAllowed);
        }
      })
      .catch(() => {});
  }, [institution?.gradeRange]);

  const [parentName, setParentName] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [address, setAddress] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await API.post('/admissions', {
        applicantName,
        dob,
        gender,
        applyingFor: applyingForGrade,
        previousSchool,
        previousMarks,
        parentName,
        parentEmail,
        parentPhone,
        address,
      });
      setSubmittedMsg(res.data?.message || 'Application submitted successfully!');
      setTimeout(() => {
        navigate('/admissions/applications');
      }, 1200);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <button
          onClick={() => navigate('/admissions/applications')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 mb-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Admissions Portal
        </button>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">New Student Admission Application</h1>
        <p className="text-xs font-semibold text-slate-500 mt-0.5">
          Intake application form for current academic session
        </p>
      </div>

      <ElevatedCard hoverable={false}>
        {submittedMsg && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            {submittedMsg} Redirecting...
          </div>
        )}
        {errorMsg && (
          <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-600" />
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Student Information */}
          <div>
            <h3 className="text-sm font-black text-slate-900 pb-2 border-b border-slate-100 mb-4">
              1. Applicant Personal & Academic Information
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Applicant Full Name *</label>
                <input
                  type="text"
                  required
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  placeholder="Enter applicant full name"
                  className="w-full px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Applying For Class ({gradeRangeMeta.shortLabel}) *</label>
                <select
                  required
                  value={applyingForGrade}
                  onChange={(e) => setApplyingForGrade(e.target.value)}
                  className="w-full px-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                >
                  {classOptions.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Date of Birth</label>
                <input
                  type="date"
                  required
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Previous School Attended *</label>
                <input
                  type="text"
                  required
                  value={previousSchool}
                  onChange={(e) => setPreviousSchool(e.target.value)}
                  placeholder="Enter previous school name"
                  className="w-full px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Previous Year Aggregate % *</label>
                <input
                  type="text"
                  required
                  value={previousMarks}
                  onChange={(e) => setPreviousMarks(e.target.value)}
                  placeholder="e.g. 91.5%"
                  className="w-full px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Parent Information */}
          <div>
            <h3 className="text-sm font-black text-slate-900 pb-2 border-b border-slate-100 mb-4">
              2. Parent / Guardian Contact Details
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Guardian Full Name *</label>
                <input
                  type="text"
                  required
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  placeholder="Enter parent or guardian name"
                  className="w-full px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Contact Phone *</label>
                <input
                  type="text"
                  required
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  placeholder="+91 98111 00000"
                  className="w-full px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Contact Email *</label>
                <input
                  type="email"
                  required
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  placeholder="guardian@email.com"
                  className="w-full px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Residential Address</label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Residential flat, street, city and pin code"
                className="w-full p-3 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <PillButton
              type="button"
              variant="outline"
              size="md"
              onClick={() => navigate('/admissions/applications')}
            >
              Cancel
            </PillButton>
            <PillButton
              type="submit"
              variant="green"
              size="md"
              disabled={submitting}
              icon={<Save className="w-4 h-4" />}
            >
              {submitting ? 'Submitting...' : 'Submit Application'}
            </PillButton>
          </div>
        </form>
      </ElevatedCard>
    </div>
  );
};

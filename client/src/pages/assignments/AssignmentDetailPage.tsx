import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  FileText,
  ArrowLeft,
  Award
} from 'lucide-react';

export const AssignmentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [submissions, setSubmissions] = useState([
    { rollNo: '1042', name: 'Aarav Sharma', submittedAt: '2026-10-24 14:20', file: 'Aarav_Calculus_Assignment.pdf', score: 95, maxScore: 100, status: 'GRADED', feedback: 'Excellent analytical steps and derivation proof.' },
    { rollNo: '1043', name: 'Ananya Verma', submittedAt: '2026-10-24 17:05', file: 'Ananya_Assignment_Final.pdf', score: 88, maxScore: 100, status: 'GRADED', feedback: 'Good methodology; check question 4 integral boundary.' },
    { rollNo: '1044', name: 'Rohan Patel', submittedAt: '2026-10-25 09:12', file: 'Rohan_P_Solutions.pdf', score: null, maxScore: 100, status: 'PENDING_REVIEW', feedback: '' },
    { rollNo: '1045', name: 'Diya Gupta', submittedAt: '2026-10-25 11:45', file: 'DiyaG_MathProblemSet.pdf', score: null, maxScore: 100, status: 'PENDING_REVIEW', feedback: '' },
  ]);

  const [gradingRoll, setGradingRoll] = useState<string | null>(null);
  const [gradeInput, setGradeInput] = useState<string>('');
  const [feedbackInput, setFeedbackInput] = useState<string>('');

  const handleOpenGradeModal = (sub: typeof submissions[0]) => {
    setGradingRoll(sub.rollNo);
    setGradeInput(sub.score ? String(sub.score) : '90');
    setFeedbackInput(sub.feedback || 'Well prepared submission.');
  };

  const handleSaveGrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingRoll) return;

    setSubmissions(prev =>
      prev.map(sub =>
        sub.rollNo === gradingRoll
          ? {
              ...sub,
              score: Number(gradeInput),
              feedback: feedbackInput,
              status: 'GRADED',
            }
          : sub
      )
    );
    setGradingRoll(null);
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div>
        <button
          onClick={() => navigate('/assignments')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 mb-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Assignments Portal
        </button>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Assignment Submissions & Evaluation</h1>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">
              Assignment #{id || 'ASG-101'} — Advanced Differential Calculus & Optimization
            </p>
          </div>
          <Badge variant="green" size="md">Due: Oct 28, 2026</Badge>
        </div>
      </div>

      {/* Assignment Summary Card */}
      <ElevatedCard hoverable={false} className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-slate-400 font-bold uppercase text-[10px]">Subject</span>
            <p className="font-extrabold text-slate-800 text-sm mt-0.5">Mathematics (MATH-101)</p>
          </div>
          <div>
            <span className="text-slate-400 font-bold uppercase text-[10px]">Target Class</span>
            <p className="font-extrabold text-slate-800 text-sm mt-0.5">Grade 10 - Section A</p>
          </div>
          <div>
            <span className="text-slate-400 font-bold uppercase text-[10px]">Submissions</span>
            <p className="font-extrabold text-emerald-600 text-sm mt-0.5">4 Submissions (100% on-time)</p>
          </div>
          <div>
            <span className="text-slate-400 font-bold uppercase text-[10px]">Maximum Marks</span>
            <p className="font-extrabold text-slate-800 text-sm mt-0.5">100 Points</p>
          </div>
        </div>
      </ElevatedCard>

      {/* Submissions Table */}
      <ElevatedCard hoverable={false} className="overflow-hidden p-0">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Student Submission Roster</h3>
          <span className="text-xs font-semibold text-slate-500">2 Graded / 2 Pending Review</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-6 py-3.5">Roll No</th>
                <th className="px-6 py-3.5">Student Name</th>
                <th className="px-6 py-3.5">Submitted Timestamp</th>
                <th className="px-6 py-3.5">Uploaded File</th>
                <th className="px-6 py-3.5 text-center">Score</th>
                <th className="px-6 py-3.5 text-center">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {submissions.map((sub) => (
                <tr key={sub.rollNo} className="hover:bg-slate-50/80 transition-colors font-medium">
                  <td className="px-6 py-4 font-bold text-slate-700">{sub.rollNo}</td>
                  <td className="px-6 py-4 font-bold text-slate-900">{sub.name}</td>
                  <td className="px-6 py-4 text-slate-500">{sub.submittedAt}</td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center gap-1.5 text-blue-600 font-bold hover:underline cursor-pointer">
                      <FileText className="w-3.5 h-3.5" /> {sub.file}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center font-black text-slate-900 text-sm">
                    {sub.score !== null ? `${sub.score}/${sub.maxScore}` : '—'}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <Badge variant={sub.status === 'GRADED' ? 'green' : 'amber'}>
                      {sub.status === 'GRADED' ? 'Graded' : 'Needs Review'}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <PillButton
                      variant={sub.status === 'GRADED' ? 'outline' : 'green'}
                      size="sm"
                      onClick={() => handleOpenGradeModal(sub)}
                    >
                      {sub.status === 'GRADED' ? 'Edit Grade' : 'Grade Submission'}
                    </PillButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ElevatedCard>

      {/* Grade Submission Modal */}
      {gradingRoll && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-base font-black text-slate-900">Evaluate Student Submission</h3>
            <p className="text-xs text-slate-500 mt-1">Roll No: {gradingRoll}</p>

            <form onSubmit={handleSaveGrade} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Score (out of 100)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  required
                  value={gradeInput}
                  onChange={(e) => setGradeInput(e.target.value)}
                  className="w-full px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Feedback / Comments</label>
                <textarea
                  rows={3}
                  value={feedbackInput}
                  onChange={(e) => setFeedbackInput(e.target.value)}
                  className="w-full p-3 text-xs font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <PillButton variant="outline" size="sm" type="button" onClick={() => setGradingRoll(null)}>
                  Cancel
                </PillButton>
                <PillButton variant="green" size="sm" type="submit" icon={<Award className="w-4 h-4" />}>
                  Save & Publish Grade
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

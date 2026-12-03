import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  FileText,
  ArrowLeft,
  Award,
  Loader2,
  BookOpen
} from 'lucide-react';
import API from '../../services/api';

export const AssignmentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [assignment, setAssignment] = useState<any>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [gradingSubmission, setGradingSubmission] = useState<any>(null);
  const [gradeInput, setGradeInput] = useState<string>('');
  const [feedbackInput, setFeedbackInput] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const fetchAssignmentDetails = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await API.get(`/assignments/${id}`);
      setAssignment(res.data?.assignment || null);
      setSubmissions(res.data?.submissions || []);
    } catch (err) {
      console.error('Error loading assignment details:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignmentDetails();
  }, [id]);

  const handleOpenGradeModal = (sub: any) => {
    setGradingSubmission(sub);
    setGradeInput(sub.score !== null && sub.score !== undefined ? String(sub.score) : String(assignment?.totalPoints || 100));
    setFeedbackInput(sub.feedback || 'Well prepared submission.');
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSubmission) return;
    setSaving(true);
    try {
      await API.put(`/assignments/submissions/${gradingSubmission._id}/grade`, {
        score: Number(gradeInput),
        feedback: feedbackInput,
      });
      setGradingSubmission(null);
      fetchAssignmentDetails();
    } catch (err) {
      console.error('Failed to grade submission:', err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" /> Loading assignment evaluation workspace...
      </div>
    );
  }

  const gradedCount = submissions.filter((s) => s.status === 'GRADED').length;
  const pendingCount = submissions.length - gradedCount;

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
              {assignment ? `${assignment.title} (${assignment.subject})` : `Assignment #${id}`}
            </p>
          </div>
          {assignment?.deadline && <Badge variant="green" size="md">Due: {assignment.deadline}</Badge>}
        </div>
      </div>

      {/* Assignment Summary Card */}
      <ElevatedCard hoverable={false} className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-slate-400 font-bold uppercase text-[10px]">Subject</span>
            <p className="font-extrabold text-slate-800 text-sm mt-0.5">{assignment?.subject || 'Coursework'}</p>
          </div>
          <div>
            <span className="text-slate-400 font-bold uppercase text-[10px]">Target Class</span>
            <p className="font-extrabold text-slate-800 text-sm mt-0.5">
              {assignment?.gradeClass || 'Grade 10'}{assignment?.section ? ` - Section ${assignment.section}` : ''}
            </p>
          </div>
          <div>
            <span className="text-slate-400 font-bold uppercase text-[10px]">Submissions Received</span>
            <p className="font-extrabold text-emerald-600 text-sm mt-0.5">{submissions.length} Submissions</p>
          </div>
          <div>
            <span className="text-slate-400 font-bold uppercase text-[10px]">Maximum Marks</span>
            <p className="font-extrabold text-slate-800 text-sm mt-0.5">{assignment?.totalPoints || 100} Points</p>
          </div>
        </div>
      </ElevatedCard>

      {/* Submissions Table */}
      <ElevatedCard hoverable={false} className="overflow-hidden p-0">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Student Submission Roster</h3>
          <span className="text-xs font-semibold text-slate-500">{gradedCount} Graded / {pendingCount} Pending Review</span>
        </div>

        {submissions.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">No student submissions received yet.</p>
            <p className="text-[11px] text-slate-400">When students submit this assignment from their portal, their entries will appear here for grading.</p>
          </div>
        ) : (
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
                  <tr key={sub._id} className="hover:bg-slate-50/80 transition-colors font-medium">
                    <td className="px-6 py-4 font-bold text-slate-700">{sub.rollNo || 'N/A'}</td>
                    <td className="px-6 py-4 font-bold text-slate-900">{sub.studentName}</td>
                    <td className="px-6 py-4 text-slate-500">{sub.submittedAt}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 text-blue-600 font-bold">
                        <FileText className="w-3.5 h-3.5" /> {sub.fileName}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center font-black text-slate-900 text-sm">
                      {sub.score !== null && sub.score !== undefined ? `${sub.score}/${sub.maxScore || 100}` : '—'}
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
        )}
      </ElevatedCard>

      {/* Grade Submission Modal */}
      {gradingSubmission && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-base font-black text-slate-900">Evaluate Student Submission</h3>
            <p className="text-xs text-slate-500 mt-1">{gradingSubmission.studentName} (Roll No: {gradingSubmission.rollNo})</p>

            <form onSubmit={handleSaveGrade} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Score (out of {gradingSubmission.maxScore || assignment?.totalPoints || 100})
                </label>
                <input
                  type="number"
                  min="0"
                  max={gradingSubmission.maxScore || assignment?.totalPoints || 100}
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
                <PillButton variant="outline" size="sm" type="button" onClick={() => setGradingSubmission(null)}>
                  Cancel
                </PillButton>
                <PillButton variant="green" size="sm" type="submit" disabled={saving} icon={<Award className="w-4 h-4" />}>
                  {saving ? 'Saving...' : 'Save & Publish Grade'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

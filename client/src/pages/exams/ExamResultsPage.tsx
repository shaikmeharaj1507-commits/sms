import React, { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Download,
  Search,
  Printer,
  Plus,
  X,
  Award,
  Loader2,
  Trash2,
  Share2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { getActiveInstitutionBranding, tryAddLogoToPdf } from '../../utils/receiptPdf';
import { getAllowedGradesForRange } from '../../utils/gradeConfig';

export const ExamResultsPage: React.FC = () => {
  const { user, institution } = useAuth();
  const canManage = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'].includes(user?.role || '');
  const allowedGrades = getAllowedGradesForRange(institution?.gradeRange);
  const defaultGradeClass = `${allowedGrades[0] || 'Grade 1'}-A`;

  const [selectedExam, setSelectedExam] = useState('ALL');
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [marksheetData, setMarksheetData] = useState<any[]>([]);
  const [examTerms, setExamTerms] = useState<string[]>([]);
  const [classOptions, setClassOptions] = useState<string[]>([]);

  const [newResult, setNewResult] = useState({
    rollNo: '',
    studentName: '',
    examTerm: '',
    gradeClass: '',
    math: 0,
    science: 0,
    english: 0,
    social: 0,
    cs: 0,
  });

  useEffect(() => {
    Promise.allSettled([API.get('/exams'), API.get('/academics/classes')]).then(([exRes, clsRes]) => {
      if (exRes.status === 'fulfilled') {
        const list = exRes.value.data?.exams || exRes.value.data?.data || [];
        const terms = Array.from(new Set(list.map((e: any) => e.term).filter(Boolean))) as string[];
        setExamTerms(terms);
      }
      if (clsRes.status === 'fulfilled') {
        const list = clsRes.value.data?.classes || clsRes.value.data?.data || [];
        const cls = Array.from(new Set(list.map((c: any) => `${c.grade}-${c.section}`))) as string[];
        setClassOptions(cls);
      }
    });
  }, []);

  const fetchResults = async () => {
    setLoading(true);
    try {
      const res = await API.get('/exams/results', {
        params: { examTerm: selectedExam, gradeClass: selectedClass },
      });
      setMarksheetData(res.data?.data || res.data?.results || []);
    } catch (err) {
      console.error('Error fetching exam results:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, [selectedExam, selectedClass]);

  const handleAddResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newResult.studentName.trim() || !newResult.rollNo.trim()) return;
    setSubmitting(true);
    try {
      await API.post('/exams/results', {
        examTerm: newResult.examTerm,
        rollNo: newResult.rollNo,
        studentName: newResult.studentName,
        gradeClass: newResult.gradeClass,
        marks: {
          math: Number(newResult.math),
          science: Number(newResult.science),
          english: Number(newResult.english),
          social: Number(newResult.social),
          cs: Number(newResult.cs),
        },
      });
      setShowAddModal(false);
      setNewResult({
        rollNo: '',
        studentName: '',
        examTerm: 'Mid-Term Examinations 2026',
        gradeClass: defaultGradeClass,
        math: 90,
        science: 85,
        english: 88,
        social: 82,
        cs: 92,
      });
      fetchResults();
    } catch (err) {
      console.error('Failed to save marksheet:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteResult = async (id: string) => {
    if (!window.confirm('Delete this student marksheet?')) return;
    try {
      await API.delete(`/exams/results/${id}`);
      fetchResults();
    } catch (err) {
      console.error('Failed to delete marksheet:', err);
    }
  };

  const buildReportCardPdf = (row: any) => {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const branding = getActiveInstitutionBranding();
    pdf.setFillColor(16, 185, 129);
    pdf.rect(0, 0, 210, 10, 'F');

    const hasLogo = tryAddLogoToPdf(pdf, branding.logo, 20, 14, 18, 18);
    const centerX = hasLogo ? 112 : 105;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(15);
    pdf.setTextColor(15, 23, 42);
    pdf.text(String(branding.name || 'Campus Institution').toUpperCase(), centerX, 20, { align: 'center' });

    pdf.setFontSize(11);
    pdf.text('OFFICIAL ACADEMIC REPORT CARD', centerX, 27, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      [row.examTerm || 'Examination Assessment', branding.address, branding.phone].filter(Boolean).join(' • '),
      centerX,
      33,
      { align: 'center' }
    );

    pdf.setDrawColor(226, 232, 240);
    pdf.line(20, 38, 190, 38);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(15, 23, 42);
    pdf.text(`Student Name: ${row.studentName}`, 25, 48);
    pdf.text(`Roll Number: ${row.rollNo}`, 25, 55);
    pdf.text(`Class & Section: ${row.gradeClass}${row.section ? ` / ${row.section}` : ''}`, 130, 48);
    pdf.text(`Class Rank: #${row.rank}`, 130, 55);

    const subjects = [
      ['Mathematics', row.marks?.math ?? 0, 100],
      ['Science', row.marks?.science ?? 0, 100],
      ['English', row.marks?.english ?? 0, 100],
      ['Social Studies', row.marks?.social ?? 0, 100],
      ['Computer Science', row.marks?.cs ?? 0, 100],
    ];

    let y = 72;
    pdf.setFillColor(241, 245, 249);
    pdf.rect(25, y - 6, 160, 10, 'F');
    pdf.setFontSize(10);
    pdf.text('Subject', 30, y);
    pdf.text('Marks Obtained', 115, y);
    pdf.text('Max Marks', 155, y);
    y += 12;

    pdf.setFont('helvetica', 'normal');
    subjects.forEach(([sub, score, max]) => {
      pdf.text(String(sub), 30, y);
      pdf.text(String(score), 125, y);
      pdf.text(String(max), 165, y);
      pdf.line(25, y + 3, 185, y + 3);
      y += 11;
    });

    y += 8;
    pdf.setFillColor(236, 253, 245);
    pdf.roundedRect(25, y, 160, 22, 3, 3, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.setTextColor(6, 95, 70);
    pdf.text(`Aggregate Total: ${row.total} / ${row.max || 500} (${row.percentage}%)`, 32, y + 9);
    pdf.text(`Final Grade: ${row.grade} — ${row.status}`, 32, y + 17);

    return pdf;
  };

  const getReportFileName = (row: any) => `ReportCard_${String(row.rollNo || 'student')}_${String(row.studentName || 'Student').replace(/\s+/g, '_')}.pdf`;
  const handleDownloadReportCard = (row: any) => buildReportCardPdf(row).save(getReportFileName(row));
  const handleShareReportCard = async (row: any) => {
    const pdf = buildReportCardPdf(row);
    const fileName = getReportFileName(row);
    const file = new File([pdf.output('blob')], fileName, { type: 'application/pdf' });
    if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      try { await navigator.share({ title: `Marksheet · ${row.studentName}`, text: `${row.examTerm} report card`, files: [file] }); }
      catch (error: any) { if (error?.name !== 'AbortError') pdf.save(fileName); }
    } else pdf.save(fileName);
  };

  const filtered = marksheetData.filter((s) =>
    (s.studentName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (s.rollNo || '').toLowerCase().includes(searchTerm.toLowerCase())
  );
  const institutionBranding = getActiveInstitutionBranding();

  // Real dynamic KPIs calculated from DB results
  const classAvg = marksheetData.length > 0
    ? (marksheetData.reduce((sum, r) => sum + (r.percentage || 0), 0) / marksheetData.length).toFixed(1)
    : '0';
  const passedCount = marksheetData.filter((r) => (r.percentage || 0) >= 40).length;
  const passRate = marksheetData.length > 0 ? Math.round((passedCount / marksheetData.length) * 100) : 0;
  const topScorer = marksheetData.length > 0
    ? [...marksheetData].sort((a, b) => (b.percentage || 0) - (a.percentage || 0))[0]
    : null;
  const distinctionCount = marksheetData.filter((r) => (r.percentage || 0) >= 75).length;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Examinations Marksheets & Gradebook</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Tabulated student scorecards, subject breakdowns, and institutional grade ranks
          </p>
        </div>

        <div className="flex items-center gap-3">
          <PillButton variant="outline" size="sm" icon={<Printer className="w-4 h-4" />} disabled={filtered.length === 0} onClick={() => window.print()}>
            Print {filtered.length === 1 ? 'Marksheet' : 'Marksheets'}
          </PillButton>
          {canManage && (
            <PillButton
              variant="green"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setShowAddModal(true)}
            >
              Enter Exam Marks
            </PillButton>
          )}
        </div>
      </div>

      <div className="marksheet-print-area" aria-hidden="true">
        {filtered.map((row) => (
          <section className="marksheet-print-page" key={`print-${row._id}`}>
            <header className="marksheet-print-header">
              {institutionBranding.logo && <img src={institutionBranding.logo} alt={`${institutionBranding.name} logo`} className="marksheet-print-logo" />}
              <p className="marksheet-print-kicker">{institutionBranding.name || 'Campus Institution'}</p>
              <h1>Student Marksheet</h1>
              <p>{[row.examTerm || 'Academic assessment', institutionBranding.address].filter(Boolean).join(' · ')}</p>
            </header>
            <div className="marksheet-print-student">
              <p><strong>Student:</strong> {row.studentName}</p>
              <p><strong>Student ID / Roll:</strong> {row.rollNo}</p>
              <p><strong>Class:</strong> {row.gradeClass}{row.section ? ` / ${row.section}` : ''}</p>
              <p><strong>Class rank:</strong> {row.rank || '—'}</p>
            </div>
            <table className="marksheet-print-table">
              <thead><tr><th>Subject</th><th>Marks obtained</th><th>Maximum marks</th></tr></thead>
              <tbody>
                {[
                  ['Mathematics', row.marks?.math],
                  ['Science', row.marks?.science],
                  ['English', row.marks?.english],
                  ['Social Studies', row.marks?.social],
                  ['Computer Science', row.marks?.cs],
                ].map(([subject, score]) => <tr key={String(subject)}><td>{subject}</td><td>{score ?? 0}</td><td>100</td></tr>)}
              </tbody>
            </table>
            <div className="marksheet-print-result">
              <span>Total: {row.total} / {row.max || 500}</span>
              <span>Percentage: {row.percentage}%</span>
              <span>Grade: {row.grade}</span>
              <span>Result: {row.status}</span>
            </div>
            <footer className="marksheet-print-footer">This marksheet is generated by {institutionBranding.name || 'Campus Institution'}.</footer>
          </section>
        ))}
      </div>

      {/* Live KPI Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Class Average</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{classAvg}%</p>
          <span className="text-[11px] font-bold text-emerald-600 mt-0.5 block">Calculated across {marksheetData.length} students</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Pass Rate</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">{passRate}%</p>
          <span className="text-[11px] font-bold text-slate-400 mt-0.5 block">{passedCount} of {marksheetData.length} Passed</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Highest Score</span>
          <p className="text-2xl font-black text-blue-600 mt-1">
            {topScorer ? `${topScorer.percentage}% (${topScorer.total}/${topScorer.max || 500})` : 'N/A'}
          </p>
          <span className="text-[11px] font-bold text-slate-600 mt-0.5 block">
            {topScorer ? topScorer.studentName : 'No marks recorded'}
          </span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Distinction Count</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{distinctionCount} Students</p>
          <span className="text-[11px] font-bold text-emerald-600 mt-0.5 block">&gt;=75% Aggregate</span>
        </ElevatedCard>
      </div>

      {/* Filter and Search Bar */}
      <ElevatedCard hoverable={false} className="p-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <select
              value={selectedExam}
              onChange={(e) => setSelectedExam(e.target.value)}
              className="px-4 py-2 text-xs font-bold rounded-full border border-slate-200 bg-white text-slate-700"
            >
              <option value="ALL">All Examinations</option>
              {Array.from(new Set([...examTerms, ...marksheetData.map((r) => r.examTerm).filter(Boolean)])).map((term) => (
                <option key={term} value={term}>{term}</option>
              ))}
            </select>

            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="px-4 py-2 text-xs font-bold rounded-full border border-slate-200 bg-white text-slate-700"
            >
              <option value="ALL">All Classes</option>
              {Array.from(new Set([...classOptions, ...marksheetData.map((r) => r.gradeClass).filter(Boolean)])).map((cls) => (
                <option key={cls} value={cls}>{cls}</option>
              ))}
            </select>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search student by name or roll..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </ElevatedCard>

      {/* Marksheet Roster Table */}
      <ElevatedCard hoverable={false} className="overflow-hidden p-0">
        {loading ? (
          <div className="py-16 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Loading exam gradebook...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center space-y-2 text-slate-500">
            <Award className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">No student marksheets tabulated yet.</p>
            <p className="text-[11px] text-slate-400">
              {canManage ? 'Click "Enter Exam Marks" to record student marks for this examination.' : 'Marksheets will appear here once evaluated by faculty.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-6 py-3.5">Rank</th>
                  <th className="px-6 py-3.5">Roll No</th>
                  <th className="px-6 py-3.5">Student Name</th>
                  <th className="px-6 py-3.5">Class / Section</th>
                  <th className="px-4 py-3.5 text-center">Math</th>
                  <th className="px-4 py-3.5 text-center">Science</th>
                  <th className="px-4 py-3.5 text-center">English</th>
                  <th className="px-4 py-3.5 text-center">Social</th>
                  <th className="px-4 py-3.5 text-center">CS</th>
                  <th className="px-6 py-3.5 text-center">Total (500)</th>
                  <th className="px-6 py-3.5 text-center">Percentage</th>
                  <th className="px-6 py-3.5 text-center">Grade</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((row) => (
                  <tr key={row._id} className="hover:bg-slate-50/80 transition-colors font-medium">
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-black text-xs ${
                        row.rank === 1 ? 'bg-amber-100 text-amber-800' :
                        row.rank === 2 ? 'bg-slate-200 text-slate-800' :
                        row.rank === 3 ? 'bg-amber-50 text-amber-700' : 'text-slate-500'
                      }`}>
                        {row.rank}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-700">{row.rollNo}</td>
                    <td className="px-6 py-4 font-bold text-slate-900">{row.studentName}</td>
                    <td className="px-6 py-4 font-semibold text-slate-700">{row.gradeClass}{row.section ? ` / ${row.section}` : ''}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks?.math ?? 0}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks?.science ?? 0}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks?.english ?? 0}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks?.social ?? 0}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks?.cs ?? 0}</td>
                    <td className="px-6 py-4 text-center font-black text-slate-900">{row.total}</td>
                    <td className="px-6 py-4 text-center font-black text-emerald-600 text-sm">{row.percentage}%</td>
                    <td className="px-6 py-4 text-center">
                      <Badge variant={row.grade === 'A+' ? 'green' : row.grade === 'A' ? 'blue' : 'amber'}>
                        {row.grade}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <PillButton
                          variant="outline"
                          size="sm"
                          icon={<Download className="w-3.5 h-3.5" />}
                          onClick={() => handleDownloadReportCard(row)}
                        >
                          Report Card PDF
                        </PillButton>
                        <PillButton
                          variant="outline"
                          size="sm"
                          icon={<Share2 className="w-3.5 h-3.5" />}
                          onClick={() => handleShareReportCard(row)}
                        >Share PDF</PillButton>
                        {canManage && (
                          <button
                            onClick={() => handleDeleteResult(row._id)}
                            className="p-1.5 text-slate-300 hover:text-rose-600 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* Add Marks Modal */}
      {showAddModal && canManage && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Enter Student Exam Marks</h3>
                  <p className="text-xs text-slate-500">Record scorecard directly into database</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddResult} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter student name"
                    value={newResult.studentName}
                    onChange={(e) => setNewResult({ ...newResult, studentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Roll Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 1041"
                    value={newResult.rollNo}
                    onChange={(e) => setNewResult({ ...newResult, rollNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Exam Term</label>
                  <input
                    type="text"
                    value={newResult.examTerm}
                    onChange={(e) => setNewResult({ ...newResult, examTerm: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class</label>
                  <input
                    type="text"
                    value={newResult.gradeClass}
                    onChange={(e) => setNewResult({ ...newResult, gradeClass: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Math</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newResult.math}
                    onChange={(e) => setNewResult({ ...newResult, math: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-xl border border-slate-200 text-center"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Science</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newResult.science}
                    onChange={(e) => setNewResult({ ...newResult, science: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-xl border border-slate-200 text-center"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">English</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newResult.english}
                    onChange={(e) => setNewResult({ ...newResult, english: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-xl border border-slate-200 text-center"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Social</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newResult.social}
                    onChange={(e) => setNewResult({ ...newResult, social: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-xl border border-slate-200 text-center"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">CS</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newResult.cs}
                    onChange={(e) => setNewResult({ ...newResult, cs: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-xl border border-slate-200 text-center"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAddModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting} icon={<Plus className="w-4 h-4" />}>
                  {submitting ? 'Saving...' : 'Save Result'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Download,
  Search,
  Printer,
  Plus,
  X,
  Award
} from 'lucide-react';

export const ExamResultsPage: React.FC = () => {
  const [selectedExam, setSelectedExam] = useState('Mid-Term Examinations 2026');
  const [selectedClass, setSelectedClass] = useState('Grade 10-A');
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  const [marksheetData, setMarksheetData] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('eduos_exam_results');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [newResult, setNewResult] = useState({
    rollNo: '',
    name: '',
    class: 'Grade 10-A',
    math: 90,
    science: 85,
    english: 88,
    social: 82,
    cs: 92,
  });

  const handleAddResult = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newResult.name.trim() || !newResult.rollNo.trim()) return;

    const total = Number(newResult.math) + Number(newResult.science) + Number(newResult.english) + Number(newResult.social) + Number(newResult.cs);
    const percentage = Number(((total / 500) * 100).toFixed(1));
    const grade = percentage >= 90 ? 'A+' : percentage >= 80 ? 'A' : percentage >= 70 ? 'B' : 'C';

    const item = {
      rollNo: newResult.rollNo.trim(),
      name: newResult.name.trim(),
      class: newResult.class,
      marks: {
        math: Number(newResult.math),
        science: Number(newResult.science),
        english: Number(newResult.english),
        social: Number(newResult.social),
        cs: Number(newResult.cs),
      },
      total,
      max: 500,
      percentage,
      grade,
      rank: marksheetData.length + 1,
      status: percentage >= 75 ? 'Passed with Distinction' : 'Passed',
    };

    const updated = [...marksheetData, item];
    setMarksheetData(updated);
    localStorage.setItem('eduos_exam_results', JSON.stringify(updated));
    setShowAddModal(false);
    setNewResult({
      rollNo: '',
      name: '',
      class: 'Grade 10-A',
      math: 90,
      science: 85,
      english: 88,
      social: 82,
      cs: 92,
    });
  };

  const filtered = marksheetData.filter(s =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) || s.rollNo.includes(searchTerm)
  );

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
          <PillButton variant="outline" size="sm" icon={<Printer className="w-4 h-4" />}>
            Print Marksheets
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowAddModal(true)}
          >
            Enter Exam Marks
          </PillButton>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Class Average</span>
          <p className="text-2xl font-black text-slate-900 mt-1">84.9%</p>
          <span className="text-[11px] font-bold text-emerald-600 mt-0.5 block">+3.1% over Term 1</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Pass Rate</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">100%</p>
          <span className="text-[11px] font-bold text-slate-400 mt-0.5 block">0 Compartments</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Highest Score</span>
          <p className="text-2xl font-black text-blue-600 mt-1">92.8% (464/500)</p>
          <span className="text-[11px] font-bold text-slate-600 mt-0.5 block">Aarav Sharma</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Distinction Count</span>
          <p className="text-2xl font-black text-slate-900 mt-1">2 Students</p>
          <span className="text-[11px] font-bold text-emerald-600 mt-0.5 block">&gt;90% Aggregate</span>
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
              <option value="Mid-Term Examinations 2026">Mid-Term Examinations 2026</option>
              <option value="Pre-Board Exams 2026">Pre-Board Exams 2026</option>
              <option value="Annual Finals 2026">Annual Finals 2026</option>
            </select>

            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="px-4 py-2 text-xs font-bold rounded-full border border-slate-200 bg-white text-slate-700"
            >
              <option value="Grade 10-A">Grade 10 - Section A</option>
              <option value="Grade 10-B">Grade 10 - Section B</option>
              <option value="Grade 11-Science">Grade 11 - Science</option>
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
        {filtered.length === 0 ? (
          <div className="py-16 text-center space-y-2 text-slate-500">
            <Award className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">No student marksheets tabulated yet.</p>
            <p className="text-[11px] text-slate-400">
              Click &quot;Enter Exam Marks&quot; to record student marks for this examination.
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
                  <tr key={row.rollNo} className="hover:bg-slate-50/80 transition-colors font-medium">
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
                    <td className="px-6 py-4 font-bold text-slate-900">{row.name}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks.math}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks.science}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks.english}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks.social}</td>
                    <td className="px-4 py-4 text-center font-bold text-slate-800">{row.marks.cs}</td>
                    <td className="px-6 py-4 text-center font-black text-slate-900">{row.total}</td>
                    <td className="px-6 py-4 text-center font-black text-emerald-600 text-sm">{row.percentage}%</td>
                    <td className="px-6 py-4 text-center">
                      <Badge variant={row.grade === 'A+' ? 'green' : row.grade === 'A' ? 'blue' : 'amber'}>
                        {row.grade}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <PillButton variant="outline" size="sm" icon={<Download className="w-3.5 h-3.5" />}>
                        Report Card
                      </PillButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* Add Marks Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Enter Student Exam Marks</h3>
                  <p className="text-xs text-slate-500">Record scorecard for {selectedExam}</p>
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
                    placeholder="e.g. Shaik Meharaj"
                    value={newResult.name}
                    onChange={(e) => setNewResult({ ...newResult, name: e.target.value })}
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
                <PillButton type="submit" variant="green" size="sm" icon={<Plus className="w-4 h-4" />}>
                  Save Result
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

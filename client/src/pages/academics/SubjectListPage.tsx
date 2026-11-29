import React, { useState } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Plus,
  Search,
  Clock,
  GraduationCap
} from 'lucide-react';

export const SubjectListPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');

  const subjects = [
    { id: 'SUB-101', name: 'Advanced Mathematics', code: 'MATH-101', department: 'Mathematics', credits: 4, hoursPerWeek: 5, faculty: 'Dr. Sunita Rao', grade: 'Grade 10 & 11' },
    { id: 'SUB-102', name: 'Data Structures & Algorithms', code: 'CS-201', department: 'Computer Science', credits: 4, hoursPerWeek: 6, faculty: 'Prof. Alok Verma', grade: 'Grade 11 & 12' },
    { id: 'SUB-103', name: 'Electromagnetism & Quantum Physics', code: 'PHY-301', department: 'Physics', credits: 4, hoursPerWeek: 5, faculty: 'Dr. Meenakshi', grade: 'Grade 12-Science' },
    { id: 'SUB-104', name: 'Organic & Inorganic Chemistry', code: 'CHEM-202', department: 'Chemistry', credits: 3, hoursPerWeek: 4, faculty: 'Dr. Rajesh Nair', grade: 'Grade 11-Science' },
    { id: 'SUB-105', name: 'English Literature & Composition', code: 'ENG-101', department: 'English', credits: 3, hoursPerWeek: 4, faculty: 'Mrs. Rekha Gupta', grade: 'Grade 9 & 10' },
    { id: 'SUB-106', name: 'Microeconomics & Business Statistics', code: 'COMM-105', department: 'Commerce', credits: 3, hoursPerWeek: 4, faculty: 'Mr. Arvind Aggarwal', grade: 'Grade 11-Commerce' },
  ];

  const filtered = subjects.filter(s =>
    (s.name.toLowerCase().includes(searchTerm.toLowerCase()) || s.code.toLowerCase().includes(searchTerm.toLowerCase())) &&
    (selectedDept === 'ALL' || s.department === selectedDept)
  );

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Curriculum & Subject Catalog</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Course syllabus credits, weekly instructional hours, and faculty assignments
          </p>
        </div>

        <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />}>
          Add New Subject
        </PillButton>
      </div>

      {/* Filter and Search Bar */}
      <ElevatedCard hoverable={false} className="p-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by subject name or code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 bg-white"
            />
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="px-4 py-2 text-xs font-bold rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white text-slate-700"
            >
              <option value="ALL">All Departments</option>
              <option value="Mathematics">Mathematics</option>
              <option value="Computer Science">Computer Science</option>
              <option value="Physics">Physics</option>
              <option value="Chemistry">Chemistry</option>
              <option value="English">English</option>
              <option value="Commerce">Commerce</option>
            </select>
          </div>
        </div>
      </ElevatedCard>

      {/* Subject Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((sub) => (
          <ElevatedCard key={sub.id} hoverable className="flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between mb-3">
                <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                  {sub.code}
                </span>
                <Badge variant="blue" size="sm">{sub.credits} Credits</Badge>
              </div>

              <h3 className="text-base font-black text-slate-900 group-hover:text-emerald-700 transition-colors">
                {sub.name}
              </h3>
              <p className="text-xs font-semibold text-emerald-600 mt-0.5">{sub.department}</p>
              <p className="text-xs text-slate-500 mt-2">Target Grade: <strong className="text-slate-700">{sub.grade}</strong></p>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-100 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span className="flex items-center gap-1.5 font-medium">
                  <GraduationCap className="w-4 h-4 text-emerald-600" /> Instructor:
                </span>
                <span className="font-bold text-slate-800">{sub.faculty}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span className="flex items-center gap-1.5 font-medium">
                  <Clock className="w-4 h-4 text-blue-600" /> Weekly Hours:
                </span>
                <span className="font-bold text-slate-800">{sub.hoursPerWeek} hrs/wk</span>
              </div>
            </div>
          </ElevatedCard>
        ))}
      </div>
    </div>
  );
};

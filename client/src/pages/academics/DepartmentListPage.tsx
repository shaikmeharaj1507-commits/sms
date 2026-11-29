import React from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Plus,
  Mail,
  GraduationCap
} from 'lucide-react';

export const DepartmentListPage: React.FC = () => {
  const departments = [
    { id: '1', name: 'Department of Computer Science & Engineering', code: 'CSE', hod: 'Prof. Alok Verma', email: 'cse.hod@apexacademy.edu', facultyCount: 14, studentCount: 380, coursesCount: 12 },
    { id: '2', name: 'Department of Pure & Applied Mathematics', code: 'MATH', hod: 'Dr. Sunita Rao', email: 'math.hod@apexacademy.edu', facultyCount: 9, studentCount: 420, coursesCount: 8 },
    { id: '3', name: 'Department of Physical Sciences', code: 'PHYS', hod: 'Dr. Meenakshi Sundaram', email: 'physics.hod@apexacademy.edu', facultyCount: 8, studentCount: 290, coursesCount: 7 },
    { id: '4', name: 'Department of Biological Sciences', code: 'BIO', hod: 'Dr. Rajesh Nair', email: 'bio.hod@apexacademy.edu', facultyCount: 7, studentCount: 240, coursesCount: 6 },
    { id: '5', name: 'Department of Commerce & Management', code: 'COMM', hod: 'Mr. Arvind Aggarwal', email: 'commerce.hod@apexacademy.edu', facultyCount: 11, studentCount: 350, coursesCount: 10 },
    { id: '6', name: 'Department of Humanities & Languages', code: 'HUM', hod: 'Mrs. Rekha Gupta', email: 'humanities.hod@apexacademy.edu', facultyCount: 6, studentCount: 220, coursesCount: 5 },
  ];

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Academic Departments</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Faculty divisions, Heads of Department (HODs), student enrollment distribution
          </p>
        </div>

        <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />}>
          Add Department
        </PillButton>
      </div>

      {/* Department Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {departments.map((dept) => (
          <ElevatedCard key={dept.id} hoverable className="flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-blue-600 text-white font-extrabold flex items-center justify-center text-xs shadow-sm">
                  {dept.code}
                </div>
                <Badge variant="green" size="sm">{dept.coursesCount} Courses</Badge>
              </div>

              <h3 className="text-base font-black text-slate-900">{dept.name}</h3>
              
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
                <GraduationCap className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>HOD: <strong className="text-slate-800">{dept.hod}</strong></span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                <Mail className="w-4 h-4 text-blue-500 shrink-0" />
                <span className="truncate">{dept.email}</span>
              </div>
            </div>

            <div className="pt-4 mt-6 border-t border-slate-100 grid grid-cols-2 gap-2 text-center text-xs">
              <div className="p-2 rounded-xl bg-slate-50">
                <p className="text-slate-400 font-semibold text-[10px] uppercase">Faculty</p>
                <p className="text-sm font-extrabold text-slate-800 mt-0.5">{dept.facultyCount} Members</p>
              </div>
              <div className="p-2 rounded-xl bg-slate-50">
                <p className="text-slate-400 font-semibold text-[10px] uppercase">Students</p>
                <p className="text-sm font-extrabold text-slate-800 mt-0.5">{dept.studentCount} Enrolled</p>
              </div>
            </div>
          </ElevatedCard>
        ))}
      </div>
    </div>
  );
};

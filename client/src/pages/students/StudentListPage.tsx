import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { Search, Plus, Filter, Eye, Edit3, Trash2, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const StudentListPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'INSTITUTION_ADMIN' || user?.role === 'PRINCIPAL';
  const isTeacher = user?.role === 'TEACHER';

  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('ALL');
  const [assignedClassLabel, setAssignedClassLabel] = useState<string | null>(null);
  const [availableGrades, setAvailableGrades] = useState<string[]>([]);
  const navigate = useNavigate();

  // For teachers: automatically default to their assigned class from administration
  useEffect(() => {
    API.get('/academics/classes')
      .then((res) => {
        const clsList = res.data?.data || res.data?.classes || [];
        const grades = Array.from(new Set(clsList.map((c: any) => c.grade).filter(Boolean))) as string[];
        if (grades.length > 0) setAvailableGrades(grades);
      })
      .catch(() => {});

    if (isTeacher && user?.email) {
      API.get('/allocations', { params: { teacherEmail: user.email } })
        .then((res) => {
          const allocs = res.data?.allocations || [];
          if (allocs.length > 0 && allocs[0].className) {
            setSelectedGrade(allocs[0].className);
            setAssignedClassLabel(`${allocs[0].className} - ${allocs[0].section || 'Section A'}`);
          }
        })
        .catch(() => {});
    }
  }, [isTeacher, user?.email]);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const res = await API.get('/students', {
        params: { search: searchTerm, grade: selectedGrade }
      });
      setStudents(res.data.students || []);
    } catch (err) {
      console.error('Failed to fetch students from API:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [searchTerm, selectedGrade]);

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to remove this student record?')) {
      try {
        await API.delete(`/students/${id}`);
        fetchStudents();
      } catch (err) {
        alert('Failed to delete student.');
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Student Directory</h1>
            {assignedClassLabel && (
              <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                Assigned: {assignedClassLabel}
              </span>
            )}
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {isTeacher
              ? 'Enrolled student roster for your allocated teaching classes'
              : 'Manage and track all enrolled student records'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <PillButton variant="outline" size="sm" icon={<RefreshCw className="w-4 h-4" />} onClick={fetchStudents}>
            Refresh
          </PillButton>
          {isAdmin && (
            <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => navigate('/students/register')}>
              Register New Student
            </PillButton>
          )}
        </div>
      </div>

      {/* Filter and Search Bar Card */}
      <ElevatedCard hoverable={false} className="p-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, ID, or Roll No..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-blue-500 bg-slate-50"
            />
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5 text-slate-400" /> Filter Grade:
            </span>
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
              className="px-3 py-2 text-xs font-semibold rounded-full border border-slate-200 bg-white focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="ALL">All Grades / Programs</option>
              {Array.from(new Set([...availableGrades, ...students.map((s) => s.gradeClass).filter(Boolean)])).map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
        </div>
      </ElevatedCard>

      {/* Real Data Table */}
      <ElevatedCard hoverable={false}>
        {loading ? (
          <div className="py-12 text-center text-xs font-bold text-slate-500 space-y-2">
            <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p>Loading student records...</p>
          </div>
        ) : students.length === 0 ? (
          <div className="py-12 text-center text-xs font-bold text-slate-500">
            No student records found matching filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold py-3 bg-slate-50/50">
                  <th className="py-3 px-4">Student ID</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Roll No</th>
                  <th className="py-3 px-4">Class / Section</th>
                  <th className="py-3 px-4">Guardian</th>
                  <th className="py-3 px-4">Attendance</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {students.map((stu) => (
                  <tr key={stu._id || stu.studentId} className="hover:bg-slate-50/80 transition-all">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{stu.studentId}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{stu.name}</td>
                    <td className="py-3.5 px-4">{stu.rollNo}</td>
                    <td className="py-3.5 px-4">{stu.gradeClass} {stu.section ? `- ${stu.section}` : ''}</td>
                    <td className="py-3.5 px-4">{stu.parentName}</td>
                    <td className="py-3.5 px-4">
                      {stu.attendancePercent !== null && stu.attendancePercent !== undefined ? (
                        <span className="font-bold text-emerald-700">{stu.attendancePercent}%</span>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">Not Marked</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={stu.status === 'Active' ? 'green' : 'amber'}>
                        {stu.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => navigate(`/students/${stu.studentId}`)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-all cursor-pointer"
                          title="View Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <button
                            onClick={() => navigate(`/students/${stu.studentId}?edit=true`)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition-all cursor-pointer"
                            title="Edit Student"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            onClick={() => handleDelete(stu._id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                            title="Delete Record"
                          >
                            <Trash2 className="w-4 h-4" />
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
    </div>
  );
};

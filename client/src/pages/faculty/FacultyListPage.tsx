import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { Search, Plus, Filter, Eye, Phone, Mail, GraduationCap, X, Trash2, FileDown, BookOpen } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { exportInstitutionTablePdf, exportInstitutionalCurriculumPdf } from '../../utils/exportUtils';

export const FacultyListPage: React.FC = () => {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [selectedTeacher, setSelectedTeacher] = useState<any | null>(null);
  const [teacherAllocations, setTeacherAllocations] = useState<any[]>([]);
  const navigate = useNavigate();

  const fetchTeachers = async () => {
    setLoading(true);
    try {
      const res = await API.get('/teachers');
      setTeachers(res.data.teachers || []);
    } catch (err) {
      console.error('Error fetching teachers:', err);
      setTeachers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, []);

  const handleViewProfile = async (tch: any) => {
    setSelectedTeacher(tch);
    setTeacherAllocations([]);
    try {
      const res = await API.get('/allocations', { params: { teacherEmail: tch.email } });
      setTeacherAllocations(res.data?.allocations || []);
    } catch {
      setTeacherAllocations([]);
    }
  };

  const handleDeleteTeacher = async (id: string) => {
    if (!window.confirm('Remove this faculty member from the directory?')) return;
    try {
      await API.delete(`/teachers/${id}`);
      setSelectedTeacher(null);
      fetchTeachers();
    } catch (err) {
      console.error('Failed to delete teacher:', err);
    }
  };

  const departmentsList = Array.from(new Set(teachers.map((t) => t.department).filter(Boolean)));

  const filteredTeachers = teachers.filter((t) =>
    ((t.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
     (t.department || '').toLowerCase().includes(searchTerm.toLowerCase())) &&
    (selectedDept === 'ALL' || (t.department || '').includes(selectedDept))
  );

  const handleExportFacultyPdf = () => {
    exportInstitutionTablePdf({
      filename: 'Faculty_Directory',
      title: 'FACULTY & STAFF DIRECTORY',
      subtitle: `Subject Filter: ${selectedDept === 'ALL' ? 'All Subjects' : selectedDept} | Records: ${filteredTeachers.length}`,
      orientation: 'landscape',
      columns: [
        { header: 'Teacher ID', width: 28, align: 'left', bold: true },
        { header: 'Full Name', width: 44, align: 'left', bold: true },
        { header: 'Subject / Role', width: 40, align: 'left' },
        { header: 'Designation', width: 34, align: 'left' },
        { header: 'Email Address', width: 54, align: 'left' },
        { header: 'Phone', width: 32, align: 'left' },
        { header: 'Status', width: 37, align: 'center' },
      ],
      rows: filteredTeachers.map((t) => [
        t.teacherId || '—',
        t.name || '—',
        t.department || 'General',
        t.designation || 'Faculty',
        t.email || '—',
        t.phone || '—',
        t.status || 'Active',
      ]),
      emptyMessage: 'No faculty members match the current filter.',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Faculty &amp; Teachers Directory</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">Manage school teachers, teaching subjects, and class allocations</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton variant="outline" size="sm" icon={<FileDown className="w-4 h-4" />} onClick={handleExportFacultyPdf}>
            Export PDF
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<BookOpen className="w-4 h-4" />} onClick={() => void exportInstitutionalCurriculumPdf()}>
            Export Curriculum
          </PillButton>
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => navigate('/faculty/new')}>
            Add Faculty Member
          </PillButton>
        </div>
      </div>

      <ElevatedCard hoverable={false} className="p-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search teacher by name or subject..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-slate-50"
            />
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5 text-slate-400" /> Subject:
            </span>
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="px-3 py-2 text-xs font-semibold rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="ALL">All Subjects</option>
              {departmentsList.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>
      </ElevatedCard>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-12 text-center text-xs font-bold text-slate-500">Loading faculty directory...</div>
        ) : filteredTeachers.length === 0 ? (
          <div className="col-span-full py-12 text-center text-xs font-bold text-slate-500">No faculty members found. Click &quot;Add Faculty Member&quot; to register staff.</div>
        ) : (
          filteredTeachers.map((tch) => (
            <ElevatedCard key={tch._id} hoverable className="space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#292D32] to-[#078653] text-white font-black text-lg flex items-center justify-center shadow-md">
                    {(tch.name || 'F').charAt(0)}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{tch.name}</h3>
                    <p className="text-xs font-semibold text-emerald-600">{tch.designation}</p>
                  </div>
                </div>
                <Badge variant="green">{tch.status}</Badge>
              </div>

              <div className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <p className="flex items-center gap-2"><GraduationCap className="w-3.5 h-3.5 text-slate-400" /> <span className="font-semibold text-slate-800">{tch.department || 'General'} Subject</span></p>
                <p className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-slate-400" /> <span>{tch.email}</span></p>
                <p className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-400" /> <span>{tch.phone || 'Not provided'}</span></p>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Assigned: {tch.assignedClasses && tch.assignedClasses.length > 0 ? tch.assignedClasses.join(', ') : 'None'}</span>
                <PillButton variant="ghost" size="sm" icon={<Eye className="w-3.5 h-3.5" />} onClick={() => handleViewProfile(tch)}>
                  View Profile
                </PillButton>
              </div>
            </ElevatedCard>
          ))
        )}
      </div>

      {/* Faculty Profile Detail Modal */}
      {selectedTeacher && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-lg shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#292D32] to-[#078653] text-white font-black text-base flex items-center justify-center">
                  {selectedTeacher.name?.charAt(0)}
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">{selectedTeacher.name}</h3>
                  <p className="text-xs font-semibold text-emerald-700">{selectedTeacher.designation} • {selectedTeacher.department}</p>
                </div>
              </div>
              <button onClick={() => setSelectedTeacher(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Teacher ID</span>
                <span className="font-bold text-slate-800">{selectedTeacher.teacherId || selectedTeacher._id}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Status</span>
                <Badge variant="green">{selectedTeacher.status || 'Active'}</Badge>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Email</span>
                <span className="font-semibold text-slate-800 truncate block">{selectedTeacher.email}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Phone</span>
                <span className="font-semibold text-slate-800">{selectedTeacher.phone || 'Not provided'}</span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider mb-2">Allocated Teaching Classes</h4>
              {teacherAllocations.length === 0 ? (
                <p className="text-xs text-slate-400 bg-slate-50 p-3 rounded-xl">No active class allocations assigned yet.</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {teacherAllocations.map((alloc: any) => (
                    <div key={alloc._id} className="p-2.5 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900">{alloc.className} ({alloc.section}) — {alloc.subject}</span>
                      <span className="text-[11px] font-semibold text-emerald-700">{alloc.roomNumber}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <PillButton
                variant="outline"
                size="sm"
                icon={<Trash2 className="w-3.5 h-3.5 text-rose-600" />}
                onClick={() => handleDeleteTeacher(selectedTeacher._id)}
              >
                Remove Faculty
              </PillButton>
              <div className="flex items-center gap-2">
                <PillButton variant="outline" size="sm" onClick={() => navigate('/teacher/allocation')}>
                  Manage Allocations
                </PillButton>
                <PillButton variant="green" size="sm" onClick={() => setSelectedTeacher(null)}>
                  Close
                </PillButton>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

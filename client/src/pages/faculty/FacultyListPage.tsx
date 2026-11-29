import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { Search, Plus, Filter, Eye, Phone, Mail, GraduationCap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';

export const FacultyListPage: React.FC = () => {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const navigate = useNavigate();

  useEffect(() => {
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
    fetchTeachers();
  }, []);

  const filteredTeachers = teachers.filter(t =>
    (t.name.toLowerCase().includes(searchTerm.toLowerCase()) || t.department.toLowerCase().includes(searchTerm.toLowerCase())) &&
    (selectedDept === 'ALL' || t.department.includes(selectedDept))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Faculty & Staff Directory</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">Manage institutional educators, departments, and course assignments</p>
        </div>

        <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => navigate('/faculty/new')}>
          Add Faculty Member
        </PillButton>
      </div>

      <ElevatedCard hoverable={false} className="p-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search faculty by name or department..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500 bg-slate-50"
            />
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5 text-slate-400" /> Department:
            </span>
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="px-3 py-2 text-xs font-semibold rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="ALL">All Departments</option>
              <option value="Mathematics">Mathematics</option>
              <option value="Computer Science">Computer Science</option>
              <option value="Physics">Physics</option>
            </select>
          </div>
        </div>
      </ElevatedCard>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-12 text-center text-xs font-bold text-slate-500">Loading faculty directory...</div>
        ) : filteredTeachers.map((tch) => (
          <ElevatedCard key={tch._id} hoverable className="space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-black text-lg flex items-center justify-center shadow-md">
                  {tch.name.charAt(0)}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{tch.name}</h3>
                  <p className="text-xs font-semibold text-emerald-600">{tch.designation}</p>
                </div>
              </div>
              <Badge variant="green">{tch.status}</Badge>
            </div>

            <div className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
              <p className="flex items-center gap-2"><GraduationCap className="w-3.5 h-3.5 text-slate-400" /> <span className="font-semibold text-slate-800">{tch.department} Department</span></p>
              <p className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-slate-400" /> <span>{tch.email}</span></p>
              <p className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-400" /> <span>{tch.phone}</span></p>
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-slate-100">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Assigned Classes: {tch.assignedClasses ? tch.assignedClasses.join(', ') : 'None'}</span>
              <PillButton variant="ghost" size="sm" icon={<Eye className="w-3.5 h-3.5" />}>View Profile</PillButton>
            </div>
          </ElevatedCard>
        ))}
      </div>
    </div>
  );
};

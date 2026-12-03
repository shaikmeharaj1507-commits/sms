import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { Plus, GraduationCap, BookOpen, Building2, Clock, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';

export const ClassListPage: React.FC = () => {
  const { user } = useAuth();
  const [allocations, setAllocations] = useState<any[]>([]);
  const [academicClasses, setAcademicClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const canAllocate = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user?.role || '');

  const fetchClassData = async () => {
    setLoading(true);
    try {
      const [allocRes, clsRes] = await Promise.allSettled([
        API.get('/allocations'),
        API.get('/academics/classes'),
      ]);
      if (allocRes.status === 'fulfilled') {
        setAllocations(allocRes.value.data?.allocations || []);
      }
      if (clsRes.status === 'fulfilled') {
        const cls = clsRes.value.data?.data || clsRes.value.data?.classes || [];
        setAcademicClasses(cls.filter((c: any) => !/grade\s*11|class\s*11/i.test(String(c.grade || ''))));
      }
    } catch (err) {
      console.error('Error fetching class allocations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClassData();
    const handleSync = () => fetchClassData();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'eduos_academics_sync_ts') fetchClassData();
    };
    window.addEventListener('eduos_academics_updated', handleSync);
    window.addEventListener('focus', handleSync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('eduos_academics_updated', handleSync);
      window.removeEventListener('focus', handleSync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Academic Structure & Classes</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">Grade sections, classroom allocations, and assigned faculty members</p>
        </div>

        {canAllocate && (
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => navigate('/teacher/allocation')}
          >
            Allocate Class & Faculty
          </PillButton>
        )}
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs font-bold text-slate-500">
          Loading classes and allocations...
        </div>
      ) : (
        <div className="space-y-8">
          {/* Admin-Configured Class Sections */}
          {academicClasses.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-black text-slate-800 tracking-tight">Institutional Classes & Sections</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {academicClasses.map((cls) => (
                  <ElevatedCard key={cls._id || cls.id} hoverable className="space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-800 font-black flex items-center justify-center text-xs">
                          {String(cls.section || 'A').replace(/^Section\s+/i, '')}
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">{cls.grade} — Section {cls.section}</h3>
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <Building2 className="w-3.5 h-3.5 text-slate-400" /> {cls.room || 'General Classroom'}
                          </p>
                        </div>
                      </div>
                      <Badge variant="green">Active Class</Badge>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-slate-600 font-medium">
                        <GraduationCap className="w-4 h-4 text-emerald-600" /> {cls.classTeacher || 'Unassigned'}
                      </span>
                      <span className="flex items-center gap-1 font-bold text-slate-800">
                        <Users className="w-3.5 h-3.5 text-slate-400" /> {cls.enrolled || 0} / {cls.capacity || 40}
                      </span>
                    </div>
                  </ElevatedCard>
                ))}
              </div>
            </div>
          )}

          {/* Faculty Class Allocations */}
          {allocations.length === 0 && academicClasses.length === 0 ? (
            <ElevatedCard hoverable={false} className="py-16 text-center space-y-3">
              <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800">No Academic Classes or Allocations Yet</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Classes and sections published by administration will automatically appear here.
              </p>
            </ElevatedCard>
          ) : allocations.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-black text-slate-800 tracking-tight">Faculty Class & Subject Allocations</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {allocations
                  .filter((alloc) => !/grade\s*11|class\s*11/i.test(String(alloc.className || '')))
                  .map((alloc) => (
                    <ElevatedCard key={alloc._id} hoverable className="space-y-4">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 font-black flex items-center justify-center text-xs">
                            {alloc.section.replace(/^Section\s+/i, '')}
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-slate-900">{alloc.className} — {alloc.section}</h3>
                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                              <Building2 className="w-3.5 h-3.5 text-slate-400" /> {alloc.roomNumber}
                            </p>
                          </div>
                        </div>
                        <Badge variant="blue">{alloc.subject}</Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                        <span>Academic Year: <strong className="text-slate-700">{alloc.academicYear}</strong></span>
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {alloc.periodsPerWeek} Periods/Wk</span>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 text-slate-600 font-medium">
                          <GraduationCap className="w-4 h-4 text-emerald-600" /> Assigned Faculty:
                        </span>
                        <span className="font-bold text-slate-800">{alloc.teacherName}</span>
                      </div>
                    </ElevatedCard>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

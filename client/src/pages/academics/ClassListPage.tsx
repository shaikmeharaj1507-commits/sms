import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { Plus, GraduationCap, BookOpen, Building2, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';

export const ClassListPage: React.FC = () => {
  const [allocations, setAllocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchClassAllocations = async () => {
      try {
        const res = await API.get('/allocations');
        setAllocations(res.data.allocations || []);
      } catch (err) {
        console.error('Error fetching class allocations:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchClassAllocations();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Academic Structure & Classes</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">Grade sections, classroom allocations, and assigned faculty members</p>
        </div>

        <PillButton
          variant="green"
          size="sm"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => navigate('/teacher/allocation')}
        >
          Allocate Class & Faculty
        </PillButton>
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs font-bold text-slate-500">
          Loading classes and allocations...
        </div>
      ) : allocations.length === 0 ? (
        <ElevatedCard hoverable={false} className="py-16 text-center space-y-3">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No Academic Allocations Yet</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Click 'Allocate Class & Faculty' to assign faculty members to grades, sections, and subjects.
          </p>
        </ElevatedCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {allocations.map((alloc) => (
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
      )}
    </div>
  );
};

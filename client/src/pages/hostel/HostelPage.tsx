import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Home,
  Phone,
  Clock,
  Sparkles,
  Bus
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { HostelWardenPortal } from './HostelWardenPortal';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const HostelPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isStudentOrParent = user?.role === 'STUDENT' || user?.role === 'PARENT';
  const isParent = user?.role === 'PARENT';

  const [student, setStudent] = useState<any>(null);
  const [hostels, setHostels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [hostelAnnouncements, setHostelAnnouncements] = useState<any[]>([]);
  const [messMenu, setMessMenu] = useState<any>(null);

  useRealtimeSync(['hostel_announcement_updated'], async () => {
    if (!isStudentOrParent) return;
    const [noticeResult, messResult] = await Promise.allSettled([API.get('/hostel/announcements'), API.get('/hostel/mess')]);
    if (noticeResult.status === 'fulfilled') setHostelAnnouncements(noticeResult.value.data?.announcements || noticeResult.value.data?.data || []);
    if (messResult.status === 'fulfilled') setMessMenu(messResult.value.data?.mess || messResult.value.data?.data || null);
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const promises: any[] = [API.get(isStudentOrParent ? '/hostel/residents' : '/hostel/rooms')];
        if (isStudentOrParent) {
          promises.push(API.get('/students/me'));
        }
        const results = await Promise.allSettled(promises);
        if (results[0].status === 'fulfilled') {
          const rooms: any[] = results[0].value.data?.rooms || results[0].value.data?.residents || results[0].value.data?.data || [];
          const blockMap: Record<string, any> = {};
          rooms.forEach((rm) => {
            const bName = rm.blockName || 'Campus Hostel Block';
            if (!blockMap[bName]) {
              blockMap[bName] = {
                id: bName,
                name: bName,
                warden: rm.wardenName || 'Hostel Warden',
                phone: rm.wardenPhone || 'Campus Desk',
                totalBeds: 0,
                occupied: 0,
                vacant: 0,
                messHall: 'Campus Mess Hall',
                curfew: rm.curfewTime || '09:30 PM',
              };
            }
            blockMap[bName].totalBeds += Number(rm.capacity || 0);
            blockMap[bName].occupied += Number(rm.occupied ?? (rm.status === 'ACTIVE_RESIDENT' ? 1 : 0));
            if (rm.roomNo) blockMap[bName].roomNo = rm.roomNo;
            blockMap[bName].vacant = Math.max(0, blockMap[bName].totalBeds - blockMap[bName].occupied);
          });
          setHostels(Object.values(blockMap));
        }
        if (isStudentOrParent && results[1] && results[1].status === 'fulfilled') {
          const resident = results[1].value.data?.student || null;
          setStudent(resident);
          if (resident?.studentType === 'Hostel') {
            const [noticeResult, messResult] = await Promise.allSettled([API.get('/hostel/announcements'), API.get('/hostel/mess')]);
            if (noticeResult.status === 'fulfilled') setHostelAnnouncements(noticeResult.value.data?.announcements || noticeResult.value.data?.data || []);
            if (messResult.status === 'fulfilled') setMessMenu(messResult.value.data?.mess || messResult.value.data?.data || null);
          }
        }
      } catch (err) {
        console.error('Error fetching hostel records:', err);
      } finally {
        setLoading(false);
      }
    };

    if (isStudentOrParent) {
      fetchData();
    } else {
      setLoading(false);
    }
  }, [isStudentOrParent]);

  if (!isStudentOrParent) {
    return <HostelWardenPortal initialTab="rooms" />;
  }

  const studentBlockName = student?.hostelBlock || '';
  const matchedHostel = studentBlockName
    ? hostels.find((h) => h.name.toLowerCase().includes(studentBlockName.toLowerCase())) || null
    : null;

  if (loading) {
    return (
      <div className="py-24 text-center space-y-3">
        <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs font-bold text-slate-500">Loading campus residency details...</p>
      </div>
    );
  }

  // If unapproved parent or unlinked parent, show pending approval notice
  if (isParent && !student) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Hostel & Residency Management</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">Hostel blocks, warden assignments, and room bed allocations</p>
        </div>
        <ElevatedCard className="p-8 text-center space-y-2 border border-amber-200 bg-amber-50/40">
          <h3 className="text-base font-black text-slate-900">Awaiting Administrator Approval</h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Child hostel residency details will unlock automatically once Administration approves and links your parent account to your child.
          </p>
        </ElevatedCard>
      </div>
    );
  }

  // If student is Day Scholar, show prompt
  if (isStudentOrParent && student?.studentType === 'Day Scholar') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Hostel & Residency Management</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">Hostel blocks, warden assignments, and room bed allocations</p>
        </div>

        <ElevatedCard className="p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-3xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <Bus className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900">Enrolled as Day Scholar Commuter</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
              {isParent ? "Your child's profile" : 'Your profile'} is registered as a <strong>Day Scholar</strong> commuting from home via institutional bus transport.
              Hostel residency access is provided for resident hostel students.
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center gap-3">
            <PillButton variant="green" size="sm" onClick={() => navigate('/transport/routes')}>
              View Your Bus Transport →
            </PillButton>
            <PillButton variant="outline" size="sm" onClick={() => navigate(isParent ? '/dashboard/parent' : '/dashboard/student')}>
              Update Category in Profile
            </PillButton>
          </div>
        </ElevatedCard>
      </div>
    );
  }

  if (isStudentOrParent && student && student.studentType !== 'Hostel') {
    return (
      <div className="mx-auto max-w-2xl py-10">
        <ElevatedCard className="border border-amber-200 bg-amber-50/60 p-8 text-center space-y-3">
          <Home className="mx-auto h-9 w-9 text-amber-700" />
          <h1 className="text-xl font-black text-slate-900">Residential type not recorded</h1>
          <p className="text-sm text-slate-600">Your institution has not assigned a day scholar or hostel status yet. Hostel and transport access will appear after the enrollment record is updated.</p>
        </ElevatedCard>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Hostel & Campus Residency</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-300">
              <Sparkles className="w-3 h-3 text-purple-600" /> Campus Residence
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Allocated room details, residency rules, and warden emergency contacts for {student?.name || 'Student'}
          </p>
        </div>
      </div>

      {/* Hostel Resident Student Card */}
      <ElevatedCard
        title="Allocated Hostel Room & Residence Record"
        subtitle="Verified campus residential assignment, room number, and warden desk contact"
        className="border-2 border-purple-500/20"
      >
        {!matchedHostel && !student?.hostelBlock ? (
          <div className="py-10 text-center space-y-2 text-slate-500">
            <Home className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">No hostel room allocation assigned yet.</p>
            <p className="text-[11px] text-slate-400">Once allocated by the Hostel Warden, room and warden details will display here.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Highlighted Banner */}
            <div className="p-5 rounded-2xl bg-gradient-to-r from-purple-950 via-slate-900 to-purple-900 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-md">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-purple-400 to-[#078653] text-slate-950 flex items-center justify-center font-black shadow-md shrink-0">
                  <Home className="w-7 h-7" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-500/30 text-purple-300 border border-purple-400/30">
                      Resident Scholar
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300">
                      Active Allocation
                    </span>
                  </div>
                  <h3 className="text-base font-black text-white mt-1">{matchedHostel?.name || student?.hostelBlock}</h3>
                  <p className="text-xs text-purple-200 mt-0.5">
                    Room: <strong>{student?.hostelRoom || 'Assigned on Check-In'}</strong>
                  </p>
                </div>
              </div>

              {matchedHostel && (
                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300 block">Warden In-Charge</span>
                  <span className="text-xs font-black text-white mt-0.5 block">{matchedHostel.warden}</span>
                  <span className="text-[11px] text-purple-200 block">{matchedHostel.phone}</span>
                </div>
              )}
            </div>

            {/* Residency Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 bg-purple-50/80 rounded-2xl border border-purple-200">
                <span className="text-[10px] font-black uppercase text-purple-800 tracking-wider block">Allocated Room</span>
                <p className="text-xl font-black text-purple-950 mt-1">{student?.hostelRoom || 'Pending'}</p>
                <span className="text-[11px] font-semibold text-purple-700 mt-0.5 block">Resident Unit</span>
              </div>

              <div className="p-4 bg-[#ECFDF5] rounded-2xl border border-[#A7F3D0]">
                <span className="text-[10px] font-black uppercase text-[#292D32] tracking-wider block">Dining & Mess</span>
                <p className="text-xl font-black text-[#292D32] mt-1">{matchedHostel?.messHall || 'Campus Mess'}</p>
                <span className="text-[11px] font-semibold text-[#078653] mt-0.5 block">Daily Meals</span>
              </div>

              <div className="p-4 bg-emerald-50/80 rounded-2xl border border-emerald-200">
                <span className="text-[10px] font-black uppercase text-emerald-800 tracking-wider block">Night Curfew</span>
                <p className="text-xl font-black text-emerald-950 mt-1">{matchedHostel?.curfew || '09:30 PM'}</p>
                <span className="text-[11px] font-semibold text-emerald-700 mt-0.5 block">Biometric Attendance</span>
              </div>

              <div className="p-4 bg-amber-50/80 rounded-2xl border border-amber-200">
                <span className="text-[10px] font-black uppercase text-amber-800 tracking-wider block">Security & Desk</span>
                <p className="text-xl font-black text-amber-950 mt-1">24/7 Patrol</p>
                <span className="text-[11px] font-semibold text-amber-700 mt-0.5 block">Campus Security</span>
              </div>
            </div>
          </div>
        )}
      </ElevatedCard>

      {student?.studentType === 'Hostel' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <ElevatedCard hoverable={false} title="Hostel Announcements" subtitle="Updates for residents in your hostel block">
            {hostelAnnouncements.length ? <div className="space-y-3">{hostelAnnouncements.slice(0, 6).map((notice) => <article key={notice._id} className="rounded-xl border border-slate-100 bg-slate-50 p-4"><div className="flex items-center justify-between gap-3"><h3 className="text-sm font-bold text-slate-900">{notice.title}</h3><Badge variant={notice.priority === 'URGENT' ? 'red' : 'blue'}>{notice.priority || 'NORMAL'}</Badge></div><p className="mt-2 text-xs leading-5 text-slate-600">{notice.content}</p><p className="mt-2 text-[11px] text-slate-400">{notice.date} | {notice.postedBy}</p></article>)}</div> : <p className="py-6 text-center text-xs text-slate-500">No announcements for your hostel yet.</p>}
          </ElevatedCard>
          <ElevatedCard hoverable={false} title="Weekly Mess Menu" subtitle={messMenu?.weekLabel || 'Meals and dining schedule'}>
            {messMenu?.schedule?.length ? <div className="space-y-2">{messMenu.schedule.map((day: any) => <div key={day.day} className="grid grid-cols-[72px_1fr] gap-3 rounded-xl bg-slate-50 p-3"><strong className="text-xs text-emerald-800">{day.day}</strong><p className="text-xs text-slate-600">Breakfast: {day.breakfast || '-'} | Lunch: {day.lunch || '-'} | Snacks: {day.snacks || '-'} | Dinner: {day.dinner || '-'}</p></div>)}{(messMenu.specialNotices || []).map((note: string, index: number) => <p key={index} className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">{note}</p>)}</div> : <p className="py-6 text-center text-xs text-slate-500">The weekly menu has not been published.</p>}
          </ElevatedCard>
        </div>
      )}
      {/* Institutional Hostel Blocks Overview */}
      <div className="space-y-4">
        <div>
          <h2 className="text-base font-black text-slate-900 tracking-tight">Institutional Residency Blocks</h2>
          <p className="text-xs text-slate-500 mt-0.5">Live capacity, warden contacts, and occupancy across campus residency buildings</p>
        </div>

        {hostels.length === 0 ? (
          <ElevatedCard hoverable={false} className="py-10 text-center text-xs text-slate-400">
            No hostel blocks added by warden yet.
          </ElevatedCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {hostels.map((h) => {
              const isAllocated = isStudentOrParent && matchedHostel && h.name === matchedHostel.name;
              return (
                <ElevatedCard
                  key={h.id}
                  hoverable
                  className={`space-y-3 ${isAllocated ? 'ring-2 ring-purple-500 bg-purple-50/20' : ''}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-800 font-bold flex items-center justify-center">
                        <Home className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{h.name}</h3>
                          {isAllocated && (
                            <Badge variant="blue" size="sm">Your Block</Badge>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">Warden: <strong>{h.warden}</strong></p>
                      </div>
                    </div>
                    <Badge variant="green">{h.vacant} Vacant</Badge>
                  </div>

                  <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                    <p className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span><strong className="text-slate-800">Warden Contact:</strong> {h.phone}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span><strong className="text-slate-800">Curfew:</strong> {h.curfew}</span>
                    </p>
                    <div className="pt-1 flex items-center justify-between text-slate-600">
                      <span>Occupancy: <strong>{h.occupied} / {h.totalBeds}</strong></span>
                      <span className="font-bold text-purple-700">
                        {h.totalBeds > 0 ? Math.round((h.occupied / h.totalBeds) * 100) : 0}% Full
                      </span>
                    </div>
                  </div>
                </ElevatedCard>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};


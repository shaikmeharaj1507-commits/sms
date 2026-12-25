import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import { StatCard } from '../../components/ui/StatCard';
import {
  Users,
  Home,
  BedDouble,
  CheckSquare,
  CalendarCheck,
  AlertTriangle,
  UserCheck,
  Utensils,
  Bell,
  BarChart3,
  RefreshCw,
  ShieldCheck,
  ArrowRight
} from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { useAuth } from '../../context/AuthContext';

export const HostelDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>({
    stats: {
      totalResidents: 0,
      totalRooms: 0,
      totalBeds: 0,
      occupiedBeds: 0,
      vacantBeds: 0,
      occupancyRate: 0,
      openComplaintsCount: 0,
      activeOutpassesCount: 0,
      inCampusVisitorsCount: 0,
    },
    recentOutpasses: [],
    recentComplaints: [],
    recentVisitors: [],
    recentAnnouncements: [],
  });

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const res = await API.get('/hostel/dashboard');
      if (res.data) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to load warden dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  useRealtimeSync(['leave_updated', 'student_updated', 'hostel_updated', 'notice_updated'], () => {
    fetchDashboardData();
  });

  const handleUpdateOutpass = async (id: string, status: string) => {
    try {
      await API.put(`/hostel/outpass/${id}/status`, { status });
      fetchDashboardData();
    } catch (err) {
      alert('Failed to update outpass.');
    }
  };

  const handleResolveComplaint = async (id: string) => {
    const note = window.prompt('Resolution note:', 'Inspected and repaired by maintenance team.');
    if (!note) return;
    try {
      await API.put(`/hostel/complaints/${id}/status`, {
        status: 'RESOLVED',
        resolutionNote: note,
      });
      fetchDashboardData();
    } catch (err) {
      alert('Failed to resolve complaint.');
    }
  };

  const handleCheckOutVisitor = async (id: string) => {
    try {
      await API.put(`/hostel/visitors/${id}/checkout`);
      fetchDashboardData();
    } catch (err) {
      alert('Failed to check out visitor.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">Hostel Operations Dashboard</h1>
            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Live
            </span>
          </div>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Chief Warden Command Center • Campus Residencies, Night Curfew & Student Safety
          </p>
        </div>

        <div className="flex items-center gap-2">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchDashboardData}
          >
            Refresh Metrics
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            onClick={() => navigate('/hostel/students')}
          >
            Manage Residents
          </PillButton>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Hostel Residents"
          value={loading ? '...' : data.stats.totalResidents || 0}
          delayIndex={0}
          icon={<Users className="w-6 h-6" />}
          colorScheme="indigo"
          badgeText="Active Students"
        />
        <StatCard
          title="Bed Occupancy"
          value={loading ? '...' : `${data.stats.occupancyRate || 0}%`}
          delayIndex={1}
          change={`${data.stats.occupiedBeds || 0} / ${data.stats.totalBeds || 0} Beds`}
          icon={<BedDouble className="w-6 h-6" />}
          colorScheme="blue"
          badgeText="Capacity"
        />
        <StatCard
          title="Available Vacancies"
          value={loading ? '...' : `${data.stats.vacantBeds || 0} Beds`}
          delayIndex={2}
          icon={<Home className="w-6 h-6" />}
          colorScheme="green"
          badgeText="Ready to Allocate"
        />
        <StatCard
          title="Open Complaints"
          value={loading ? '...' : `${data.stats.openComplaintsCount || 0} Tickets`}
          delayIndex={3}
          icon={<AlertTriangle className="w-6 h-6" />}
          colorScheme="amber"
          badgeText="Action Required"
        />
      </div>

      {user?.role !== 'WARDEN' && <>{/* Operational Modules Navigation Cards (Dedicated places) */}
      <div>
        <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider mb-3">Hostel Management Modules</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <button
            onClick={() => navigate('/hostel/students')}
            className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md transition-all text-left group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#078653] flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
              <Users className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-slate-900">Hostel Students</h4>
            <p className="text-[11px] text-slate-400 mt-0.5">Roster & Allocations →</p>
          </button>

          <button
            onClick={() => navigate('/hostel/rooms')}
            className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md transition-all text-left group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#F1F5F9] text-[#292D32] flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
              <Home className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-slate-900">Rooms & Blocks</h4>
            <p className="text-[11px] text-slate-400 mt-0.5">Beds & Vacancies →</p>
          </button>

          <button
            onClick={() => navigate('/hostel/attendance')}
            className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md transition-all text-left group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
              <CheckSquare className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-slate-900">Night Attendance</h4>
            <p className="text-[11px] text-slate-400 mt-0.5">Roll Call Log →</p>
          </button>

          <button
            onClick={() => navigate('/hostel/outpass')}
            className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md transition-all text-left group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-slate-900">Leave & Outpass</h4>
            <p className="text-[11px] text-slate-400 mt-0.5">Gate Pass Desk →</p>
          </button>

          <button
            onClick={() => navigate('/hostel/complaints')}
            className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md transition-all text-left group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-slate-900">Complaints</h4>
            <p className="text-[11px] text-slate-400 mt-0.5">Maintenance Log →</p>
          </button>

          {data.visitorManagementEnabled && <button
            onClick={() => navigate('/hostel/visitors')}
            className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md transition-all text-left group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
              <UserCheck className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-slate-900">Visitor Desk</h4>
            <p className="text-[11px] text-slate-400 mt-0.5">Guest Check-In →</p>
          </button>}

          <button
            onClick={() => navigate('/hostel/mess')}
            className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md transition-all text-left group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
              <Utensils className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-slate-900">Mess Management</h4>
            <p className="text-[11px] text-slate-400 mt-0.5">Weekly Menu →</p>
          </button>

          <button
            onClick={() => navigate('/hostel/announcements')}
            className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md transition-all text-left group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
              <Bell className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-slate-900">Announcements</h4>
            <p className="text-[11px] text-slate-400 mt-0.5">Hostel Circulars →</p>
          </button>

          <button
            onClick={() => navigate('/hostel/reports')}
            className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md transition-all text-left group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
              <BarChart3 className="w-5 h-5" />
            </div>
            <h4 className="text-xs font-bold text-slate-900">Hostel Reports</h4>
            <p className="text-[11px] text-slate-400 mt-0.5">CSV Audits →</p>
          </button>
        </div>
      </div>
      </>}

      {/* Operational Widgets Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Outpasses Widget */}
        <ElevatedCard
          hoverable={false}
          title="Active Gate Passes (Currently Out)"
          subtitle="Students with approved outpass expected back before curfew"
          action={
            <PillButton
              variant="outline"
              size="sm"
              onClick={() => navigate('/hostel/outpass')}
              icon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Open Outpass Desk
            </PillButton>
          }
        >
          {data.recentOutpasses.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">All residents are currently inside campus.</p>
          ) : (
            <div className="space-y-3 text-xs">
              {data.recentOutpasses.slice(0, 4).map((op: any) => (
                <div key={op._id} className="p-3 rounded-2xl border border-slate-100 bg-slate-50 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{op.studentName}</span>
                      <span className="text-[10px] font-mono text-slate-500">{op.passNumber}</span>
                      <Badge variant={op.status === 'APPROVED' ? 'amber' : op.status === 'RETURNED' ? 'green' : 'neutral'}>
                        {op.status}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {op.blockName} • Return: <strong>{op.expectedReturnTime}</strong> ({op.expectedReturnDate})
                    </p>
                  </div>
                  {op.status === 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() => handleUpdateOutpass(op._id, 'RETURNED')}
                      className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white font-bold text-[10px] hover:bg-emerald-700"
                    >
                      Mark In
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </ElevatedCard>

        {/* Maintenance Complaints Widget */}
        <ElevatedCard
          hoverable={false}
          title="Recent Maintenance Requests"
          subtitle="Track resolution progress on plumbing, electrical, and facility tickets"
          action={
            <PillButton
              variant="outline"
              size="sm"
              onClick={() => navigate('/hostel/complaints')}
              icon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Open Complaints Desk
            </PillButton>
          }
        >
          {data.recentComplaints.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">Zero open maintenance complaints.</p>
          ) : (
            <div className="space-y-3 text-xs">
              {data.recentComplaints.slice(0, 4).map((c: any) => (
                <div key={c._id} className="p-3 rounded-2xl border border-slate-100 bg-slate-50 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{c.ticketId}</span>
                      <Badge variant={c.status === 'OPEN' ? 'red' : c.status === 'IN_PROGRESS' ? 'amber' : 'green'}>
                        {c.status}
                      </Badge>
                      <span className="text-[11px] text-slate-600 font-semibold">{c.category}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {c.roomNo} • {c.description}
                    </p>
                  </div>
                  {c.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      onClick={() => handleResolveComplaint(c._id)}
                      className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white font-bold text-[10px] hover:bg-emerald-700"
                    >
                      Resolve
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </ElevatedCard>
      </div>

      {/* In-Campus Visitors Widget */}
      {data.visitorManagementEnabled && data.recentVisitors && data.recentVisitors.length > 0 && (
        <ElevatedCard
          hoverable={false}
          title="Visitors Inside Campus Residencies"
          subtitle="Guests and parents currently checked in at the security desk"
          action={
            <PillButton
              variant="outline"
              size="sm"
              onClick={() => navigate('/hostel/visitors')}
              icon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Open Visitor Register
            </PillButton>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {data.recentVisitors.filter((v: any) => v.status === 'IN_CAMPUS').slice(0, 3).map((v: any) => (
              <div key={v._id} className="p-4 rounded-2xl border border-purple-100 bg-purple-50/50 flex flex-col justify-between space-y-2">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{v.visitorName}</span>
                    <Badge variant="green">In Campus</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">Visiting: <strong>{v.residentName}</strong> ({v.roomNo})</p>
                  <p className="text-[10px] text-slate-400">Entry: {v.checkInTime} • {v.relationship}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCheckOutVisitor(v._id)}
                  className="w-full py-1.5 rounded-xl bg-slate-900 text-white font-bold text-[11px] hover:bg-slate-800"
                >
                  Process Check-Out
                </button>
              </div>
            ))}
          </div>
        </ElevatedCard>
      )}
    </div>
  );
};

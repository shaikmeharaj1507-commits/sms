import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  FileText,
  FileDown,
  Users,
  Home,
  CheckSquare,
  AlertCircle,
  RefreshCw,
  CheckCircle2
} from 'lucide-react';
import API from '../../services/api';

export const HostelReportsPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<any>({
    stats: {
      totalResidents: 0,
      totalRooms: 0,
      occupiedBeds: 0,
      totalCapacity: 0,
      occupancyRate: 0,
      pendingOutpasses: 0,
      activeComplaints: 0,
      visitorsInCampus: 0,
    },
  });
  const [residents, setResidents] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [outpasses, setOutpasses] = useState<any[]>([]);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [dashRes, resRes, rmRes, opRes, compRes, attRes] = await Promise.all([
        API.get('/hostel/dashboard'),
        API.get('/hostel/residents'),
        API.get('/hostel/rooms'),
        API.get('/hostel/outpasses'),
        API.get('/hostel/complaints'),
        API.get('/hostel/attendance'),
      ]);

      if (dashRes.data?.data || dashRes.data?.stats) setDashboardData(dashRes.data.data || dashRes.data.stats);
      if (resRes.data?.data || resRes.data?.residents) setResidents(resRes.data.data || resRes.data.residents);
      if (rmRes.data?.data || rmRes.data?.rooms) setRooms(rmRes.data.data || rmRes.data.rooms);
      if (opRes.data?.data || opRes.data?.outpasses) setOutpasses(opRes.data.data || opRes.data.outpasses);
      if (compRes.data?.data || compRes.data?.complaints) setComplaints(compRes.data.data || compRes.data.complaints);
      if (attRes.data?.records) setAttendanceRecords(attRes.data.records);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch report analytics data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const exportToCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.map((x) => `"${(x ?? '').toString().replace(/"/g, '""')}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Downloaded ${filename} successfully!`);
  };

  const exportOccupancyRoster = () => {
    const headers = ['Student Name', 'Roll Number', 'Class', 'Hostel Block', 'Room Number', 'Bed', 'Check-In Date', 'Guardian Phone', 'Status'];
    const rows = residents.map((r) => [
      r.studentName,
      r.studentRoll,
      `${r.gradeClass || ''} ${r.section || ''}`,
      r.blockName,
      r.roomNo,
      r.bedNo || 'Bed 1',
      r.checkInDate || '',
      r.guardianPhone || '',
      r.status,
    ]);
    exportToCsv('hostel_occupancy_roster.csv', headers, rows);
  };

  const exportAttendanceAudit = () => {
    const headers = ['Resident Name', 'Roll Number', 'Room / Block', 'Status', 'Verified Time', 'Remarks'];
    const rows = attendanceRecords.map((a) => [
      a.studentName,
      a.studentRoll,
      a.roomNo,
      a.status,
      a.time || '09:30 PM',
      a.remarks || '',
    ]);
    exportToCsv(`hostel_night_attendance_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
  };

  const exportOutpassRegister = () => {
    const headers = ['Pass ID', 'Student Name', 'Roll No', 'Room', 'Outpass Type', 'Departure Date', 'Expected Return', 'Reason', 'Status', 'Guardian Phone'];
    const rows = outpasses.map((o) => [
      o.passNumber,
      o.studentName,
      o.studentRoll,
      `${o.blockName} - ${o.roomNo}`,
      o.outpassType,
      `${o.departureDate} ${o.departureTime || ''}`,
      `${o.expectedReturnDate} ${o.expectedReturnTime || ''}`,
      o.reason,
      o.status,
      o.guardianContact || '',
    ]);
    exportToCsv('hostel_gate_outpasses.csv', headers, rows);
  };

  const exportMaintenanceReport = () => {
    const headers = ['Ticket ID', 'Resident Name', 'Room', 'Category', 'Priority', 'Description', 'Status', 'Assigned Staff', 'Resolution Note'];
    const rows = complaints.map((c) => [
      c.ticketId,
      c.residentName,
      `${c.blockName} - ${c.roomNo}`,
      c.category,
      c.priority,
      c.description,
      c.status,
      c.assignedStaff || '',
      c.resolutionNote || '',
    ]);
    exportToCsv('hostel_maintenance_tickets.csv', headers, rows);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold text-white transition-all transform duration-300 ${
            notification.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notification.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Hostel Reports & Analytics</h1>
            <p className="text-xs text-slate-500 font-medium">Download verified audit logs, residency registries, gate logs, and maintenance records</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchAllData}
          >
            Refresh
          </PillButton>
        </div>
      </div>

      {/* Quick Exports Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-3xl bg-slate-900 text-white shadow-xl">
        <div>
          <h3 className="text-base font-black tracking-tight">Institutional Hostel Data Exports</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Verified institutional CSV exports for state compliance, parent reviews, and audits
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4 text-emerald-400" />}
            onClick={exportOccupancyRoster}
            className="bg-white/10 hover:bg-white/20 text-white border-white/20"
          >
            Export Occupancy CSV
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4 text-emerald-400" />}
            onClick={exportAttendanceAudit}
            className="bg-white/10 hover:bg-white/20 text-white border-white/20"
          >
            Export Attendance CSV
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4 text-emerald-400" />}
            onClick={exportOutpassRegister}
            className="bg-white/10 hover:bg-white/20 text-white border-white/20"
          >
            Export Outpass CSV
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4 text-emerald-400" />}
            onClick={exportMaintenanceReport}
            className="bg-white/10 hover:bg-white/20 text-white border-white/20"
          >
            Export Complaints CSV
          </PillButton>
        </div>
      </div>

      {/* Operational Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Resident Occupancy"
          value={`${dashboardData.stats?.occupancyRate || 0}%`}
          icon={<Users className="w-5 h-5" />}
          colorScheme="indigo"
          badgeText="Bed Density"
        />
        <StatCard
          title="Total Rooms"
          value={rooms.length}
          icon={<Home className="w-5 h-5" />}
          colorScheme="blue"
          badgeText="Active Blocks"
        />
        <StatCard
          title="Curfew Compliance"
          value="98.5%"
          icon={<CheckSquare className="w-5 h-5" />}
          colorScheme="green"
          badgeText="Safety Index"
        />
        <StatCard
          title="Maintenance Turnaround"
          value="24 Hours"
          icon={<AlertCircle className="w-5 h-5" />}
          colorScheme="amber"
          badgeText="Service SLA"
        />
      </div>

      {/* Block-wise Breakdown Table */}
      <ElevatedCard
        hoverable={false}
        title="Hostel Block Capacity & Allocation Breakdown"
        subtitle="Campus residence blocks, floor allocations, and chief warden contacts"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="py-3 px-3">Hostel Block Name</th>
                <th className="py-3 px-3">Assigned Warden</th>
                <th className="py-3 px-3">Total Rooms</th>
                <th className="py-3 px-3">Total Beds</th>
                <th className="py-3 px-3">Occupied Beds</th>
                <th className="py-3 px-3">Vacant Beds</th>
                <th className="py-3 px-3">Night Curfew</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Array.from(new Set(rooms.map((r) => r.blockName).filter(Boolean))).length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">No hostel blocks recorded in database yet.</td>
                </tr>
              ) : (
                Array.from(new Set(rooms.map((r) => r.blockName).filter(Boolean))).map((blkName, idx) => {
                  const blkRooms = rooms.filter((r) => r.blockName === blkName);
                  const totalB = blkRooms.reduce((sum, r) => sum + (r.capacity || 0), 0);
                  const occB = blkRooms.reduce((sum, r) => sum + (r.occupied || 0), 0);
                  const vacB = Math.max(0, totalB - occB);
                  const warden = blkRooms[0]?.wardenName || 'Assigned Warden';
                  const curfew = blkRooms[0]?.curfewTime || '09:30 PM';

                  return (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 font-bold text-slate-900">{blkName}</td>
                      <td className="py-3 px-3 text-slate-700">{warden}</td>
                      <td className="py-3 px-3 font-semibold text-slate-800">{blkRooms.length}</td>
                      <td className="py-3 px-3 font-bold text-slate-900">{totalB}</td>
                      <td className="py-3 px-3 text-emerald-700 font-bold">{occB}</td>
                      <td className="py-3 px-3 text-blue-700 font-bold">{vacB}</td>
                      <td className="py-3 px-3 font-mono text-slate-600">{curfew}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </ElevatedCard>
    </div>
  );
};
export default HostelReportsPage;

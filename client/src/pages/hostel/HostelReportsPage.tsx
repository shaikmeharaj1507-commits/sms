import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  FileText,
  FileDown,
  Users,
  Home,
  CheckSquare,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Plus,
  Trash2,
  X
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getActiveInstitutionBranding, tryAddLogoToPdf } from '../../utils/receiptPdf';

export const HostelReportsPage: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<any>({
    totalResidents: 0,
    totalRooms: 0,
    totalBeds: 0,
    occupiedBeds: 0,
    occupancyRate: 0,
    curfewComplianceRate: null,
    attendanceLogsCount: 0,
    resolvedComplaints: 0,
    totalComplaints: 0,
    totalOutpasses: 0,
  });
  const [residents, setResidents] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [outpasses, setOutpasses] = useState<any[]>([]);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [savedReports, setSavedReports] = useState<any[]>([]);
  const [reportBranding, setReportBranding] = useState<any>({});
  const [blockBreakdown, setBlockBreakdown] = useState<any[]>([]);
  const [attendanceTrend, setAttendanceTrend] = useState<any[]>([]);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Save report snapshot modal
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [savingReport, setSavingReport] = useState(false);
  const [reportForm, setReportForm] = useState({
    title: '',
    reportType: 'FULL_AUDIT',
    blockFilter: 'ALL',
    notes: '',
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [repRes, attRes] = await Promise.all([
        API.get('/hostel/reports'),
        API.get('/hostel/attendance'),
      ]);

      const d = repRes.data || {};
      if (d.metrics) setMetrics(d.metrics);
      setReportBranding(d.reportBranding || {});
      setBlockBreakdown(d.blockBreakdown || []);
      setAttendanceTrend(d.attendanceTrend || []);
      if (d.residents) setResidents(d.residents);
      if (d.rooms) setRooms(d.rooms);
      if (d.outpasses) setOutpasses(d.outpasses);
      if (d.complaints) setComplaints(d.complaints);
      if (d.savedReports) setSavedReports(d.savedReports);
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

  const handleSaveSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingReport(true);
    try {
      const res = await API.post('/hostel/reports', {
        ...reportForm,
        generatedBy: user?.name || 'Hostel Warden',
      });
      showToast(res.data?.message || 'Hostel audit report saved to database!');
      setShowSaveModal(false);
      setReportForm({ title: '', reportType: 'FULL_AUDIT', blockFilter: 'ALL', notes: '' });
      await fetchAllData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to save hostel report.', 'error');
    } finally {
      setSavingReport(false);
    }
  };

  const handleDeleteSavedReport = async (id: string) => {
    if (!window.confirm('Delete this saved hostel audit report?')) return;
    try {
      await API.delete(`/hostel/reports/${id}`);
      showToast('Saved report removed.');
      await fetchAllData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to remove report.', 'error');
    }
  };

  const downloadPdfSummary = (snapshot?: any) => {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const brand = snapshot?.institutionSnapshot || reportBranding || getActiveInstitutionBranding();
    const summary = snapshot?.summary || metrics;
    const blocks = snapshot?.analyticsSnapshot?.blockBreakdown || blockBreakdown;
    const trend = snapshot?.analyticsSnapshot?.attendanceTrend || attendanceTrend;
    const pageWidth = pdf.internal.pageSize.getWidth();
    const drawHeader = (page: number) => {
      pdf.setFillColor(6, 78, 59); pdf.rect(0, 0, pageWidth, 39, 'F');
      tryAddLogoToPdf(pdf, brand.logo, 16, 8, 22, 22);
      const left = brand.logo ? 44 : 18;
      pdf.setTextColor(255, 255, 255); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(14);
      pdf.text(String(brand.name || 'Institution').toUpperCase(), left, 15, { maxWidth: 150 });
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8);
      if (brand.address) pdf.text(String(brand.address), left, 21, { maxWidth: 150 });
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(11);
      pdf.text('HOSTEL OPERATIONS STATEMENT', left, 30);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8);
      pdf.text(`Report ${snapshot?.reportId || 'LIVE'}  |  ${snapshot?.reportType || 'CURRENT SUMMARY'}  |  ${snapshot?.generatedDate || new Date().toISOString().slice(0, 10)}`, pageWidth - 16, 30, { align: 'right' });
      pdf.setTextColor(30, 41, 59);
      if (page > 1) pdf.setFontSize(8);
    };
    const footer = () => { const n = pdf.getNumberOfPages(); for (let i = 1; i <= n; i += 1) { pdf.setPage(i); pdf.setDrawColor(203, 213, 225); pdf.line(16, 282, 194, 282); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.setTextColor(100, 116, 139); pdf.text(`${brand.hostelName || 'Hostel'}  |  Warden: ${brand.wardenName || snapshot?.generatedBy || user?.name || 'N/A'}`, 16, 287, { maxWidth: 140 }); pdf.text(`Page ${i} of ${n}`, 194, 287, { align: 'right' }); } };
    drawHeader(1);
    pdf.setTextColor(15, 23, 42); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(13); pdf.text(snapshot?.title || 'Current Hostel Summary', 16, 50);
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.setTextColor(71, 85, 105); pdf.text(`Institution: ${brand.name || 'N/A'}    Hostel: ${brand.hostelName || 'N/A'}`, 16, 57);
    pdf.text(`Prepared by: ${snapshot?.generatedBy || brand.wardenName || user?.name || 'Hostel Warden'}    Scope: ${snapshot?.blockFilter || 'All blocks'}`, 16, 63);
    const cards = [['ACTIVE RESIDENTS', summary.totalResidents], ['BED OCCUPANCY', `${summary.occupiedBeds || 0}/${summary.totalBeds || 0} (${summary.occupancyRate || 0}%)`], ['CURFEW COMPLIANCE', summary.curfewComplianceRate == null ? 'No logs' : `${summary.curfewComplianceRate}%`], ['OPEN / TOTAL TICKETS', `${Math.max(0, (summary.totalComplaints || 0) - (summary.resolvedComplaints || 0))}/${summary.totalComplaints || 0}`]];
    cards.forEach(([label, value], i) => { const x = 16 + i * 45; pdf.setFillColor(236, 253, 245); pdf.roundedRect(x, 72, 41, 23, 2, 2, 'F'); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(7); pdf.setTextColor(5, 150, 105); pdf.text(String(label), x + 3, 79, { maxWidth: 35 }); pdf.setFontSize(10.5); pdf.setTextColor(15, 23, 42); pdf.text(String(value), x + 3, 89, { maxWidth: 35 }); });
    let y = 107;
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10); pdf.setTextColor(15, 23, 42); pdf.text('Block occupancy analysis', 16, y); y += 7;
    if (!blocks.length) { pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.text('No block analytics are available for this report.', 16, y + 3); y += 12; }
    blocks.slice(0, 7).forEach((block: any) => { pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.text(`${block.blockName} (${block.occupied}/${block.beds} beds)`, 16, y + 4, { maxWidth: 70 }); pdf.setFillColor(226, 232, 240); pdf.roundedRect(90, y, 80, 5, 2, 2, 'F'); pdf.setFillColor(16, 185, 129); pdf.roundedRect(90, y, Math.max(1, 80 * Math.min(100, Number(block.occupancyRate || 0)) / 100), 5, 2, 2, 'F'); pdf.setFont('helvetica', 'bold'); pdf.text(`${block.occupancyRate || 0}%`, 192, y + 4, { align: 'right' }); y += 10; });
    y += 5; pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10); pdf.text('Night attendance trend', 16, y); y += 8;
    if (trend.length) { const chartX = 20, chartW = 164, chartH = 35; pdf.setDrawColor(203, 213, 225); pdf.line(chartX, y + chartH, chartX + chartW, y + chartH); trend.slice(-10).forEach((point: any, i: number, arr: any[]) => { const gap = chartW / Math.max(arr.length, 1); const h = chartH * Math.min(100, Number(point.rate || 0)) / 100; pdf.setFillColor(16, 185, 129); pdf.roundedRect(chartX + i * gap + 2, y + chartH - h, Math.max(4, gap - 5), h, 1, 1, 'F'); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(6); pdf.setTextColor(71, 85, 105); pdf.text(String(point.date || '').slice(5), chartX + i * gap + gap / 2, y + chartH + 5, { align: 'center' }); }); y += chartH + 13; } else { pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.text('No attendance trend data is available.', 16, y + 3); y += 10; }
    if (y > 250) { pdf.addPage(); drawHeader(2); y = 50; }
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10); pdf.setTextColor(15, 23, 42); pdf.text('Report detail', 16, y); y += 7;
    const detailRows: [string, string][] = [['Rooms in operation', String(summary.totalRooms || 0)], ['Total bed capacity', String(summary.totalBeds || 0)], ['Gate outpasses recorded', String(summary.totalOutpasses || 0)], ['Resolved maintenance tickets', `${summary.resolvedComplaints || 0} / ${summary.totalComplaints || 0}`], ['Report reference', snapshot?.reportId || 'LIVE']];
    detailRows.forEach(([label, value], i) => { if (i % 2 === 0) { pdf.setFillColor(248, 250, 252); pdf.rect(16, y - 4, 178, 9, 'F'); } pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.text(label, 20, y + 1); pdf.setFont('helvetica', 'bold'); pdf.text(value, 190, y + 1, { align: 'right' }); y += 9; });
    if (snapshot?.notes) { y += 7; pdf.setFont('helvetica', 'bold'); pdf.text('Warden remarks', 16, y); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.text(pdf.splitTextToSize(String(snapshot.notes), 175), 16, y + 6); }
    footer(); pdf.save(`${snapshot?.reportId || 'Hostel_Operations_Statement'}.pdf`); showToast('Hostel operations statement downloaded.');
  };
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
      a.time || '',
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

  const blockNames = Array.from(new Set(rooms.map((r) => r.blockName).filter(Boolean)));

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
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Hostel Reports & Analytics</h1>
            <p className="text-xs text-slate-500 font-medium">
              Live MongoDB hostel metrics, verified CSV/PDF exports, and saved compliance audit snapshots
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchAllData}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4 text-emerald-600" />}
            onClick={() => downloadPdfSummary()}
          >
            Download PDF
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowSaveModal(true)}
          >
            Save Audit Report
          </PillButton>
        </div>
      </div>

      {/* Operational Metrics Cards (100% Real MongoDB Data) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Resident Occupancy"
          value={loading ? '...' : `${metrics.occupancyRate}%`}
          icon={<Users className="w-5 h-5" />}
          colorScheme="indigo"
          badgeText={`${metrics.occupiedBeds}/${metrics.totalBeds} Beds`}
        />
        <StatCard
          title="Total Rooms"
          value={loading ? '...' : metrics.totalRooms}
          icon={<Home className="w-5 h-5" />}
          colorScheme="blue"
          badgeText={`${metrics.totalResidents} Active`}
        />
        <StatCard
          title="Night Roll Compliance"
          value={
            loading
              ? '...'
              : metrics.curfewComplianceRate !== null
              ? `${metrics.curfewComplianceRate}%`
              : 'No Logs'
          }
          icon={<CheckSquare className="w-5 h-5" />}
          colorScheme="green"
          badgeText={`${metrics.attendanceLogsCount} Verified`}
        />
        <StatCard
          title="Maintenance Resolution"
          value={loading ? '...' : `${metrics.resolvedComplaints} / ${metrics.totalComplaints}`}
          icon={<AlertCircle className="w-5 h-5" />}
          colorScheme="amber"
          badgeText="Resolved Tickets"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <ElevatedCard hoverable={false} title="Block occupancy" subtitle="Bed occupancy by hostel block">
          {blockBreakdown.length ? <div className="space-y-4">{blockBreakdown.map((block) => <div key={block.blockName} className="space-y-1.5"><div className="flex justify-between text-xs"><span className="font-bold text-slate-700">{block.blockName}</span><span className="text-slate-500">{block.occupied}/{block.beds} beds · {block.occupancyRate}%</span></div><div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 transition-all duration-700" style={{ width: `${Math.min(100, block.occupancyRate || 0)}%` }} /></div></div>)}</div> : <p className="py-6 text-center text-xs text-slate-500">No block data to chart yet.</p>}
        </ElevatedCard>
        <ElevatedCard hoverable={false} title="Night attendance trend" subtitle="Presence rate across recent hostel roll calls">
          {attendanceTrend.length ? <div className="flex h-40 items-end gap-2 border-b border-slate-200 px-2">{attendanceTrend.slice(-12).map((point) => <div key={point.date} className="group flex h-full flex-1 flex-col items-center justify-end gap-2"><span className="text-[10px] font-bold text-slate-500">{point.rate}%</span><div title={`${point.date}: ${point.present}/${point.total}`} className="w-full max-w-8 rounded-t-md bg-gradient-to-t from-emerald-700 to-emerald-400 transition-all duration-500 group-hover:from-teal-700 group-hover:to-teal-400" style={{ height: `${Math.max(4, point.rate || 0)}%` }} /><span className="pb-1 text-[9px] text-slate-400">{String(point.date || '').slice(5)}</span></div>)}</div> : <p className="py-6 text-center text-xs text-slate-500">Attendance trend will appear when roll-call records are available.</p>}
        </ElevatedCard>
      </div>

      {/* Institutional Hostel Data Exports (Website-Matched Light Card) */}
      <ElevatedCard
        hoverable={false}
        title="Institutional Hostel Data Exports"
        subtitle="Export live residency, curfew roll-call, gate outpass, and maintenance logs"
      >
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <PillButton variant="outline" size="sm" icon={<FileDown className="w-4 h-4 text-emerald-600" />} onClick={exportOccupancyRoster}>
            Occupancy Roster CSV ({residents.length})
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<FileDown className="w-4 h-4 text-[#078653]" />} onClick={exportAttendanceAudit}>
            Night Attendance CSV ({attendanceRecords.length})
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<FileDown className="w-4 h-4 text-[#292D32]" />} onClick={exportOutpassRegister}>
            Gate Outpasses CSV ({outpasses.length})
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<FileDown className="w-4 h-4 text-amber-600" />} onClick={exportMaintenanceReport}>
            Maintenance Tickets CSV ({complaints.length})
          </PillButton>
        </div>
      </ElevatedCard>

      {/* Saved Hostel Audit Reports Archive (Persisted in MongoDB) */}
      <ElevatedCard
        hoverable={false}
        title="Saved Hostel Audit Reports"
        subtitle="Audit snapshots persisted in MongoDB for administrative compliance"
      >
        {savedReports.length === 0 ? (
          <div className="py-10 text-center space-y-2 text-slate-400">
            <FileText className="w-8 h-8 mx-auto text-slate-300" />
            <p className="text-xs font-semibold text-slate-600">No saved audit report snapshots yet.</p>
            <p className="text-[11px]">Click &quot;Save Audit Report&quot; above to save a permanent live snapshot in the database.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Report ID</th>
                  <th className="py-3 px-3">Report Title & Notes</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Date & Author</th>
                  <th className="py-3 px-3">Snapshot Metrics</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {savedReports.map((rep) => (
                  <tr key={rep._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-mono font-bold text-slate-800">{rep.reportId}</td>
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{rep.title}</p>
                      {rep.notes && <p className="text-[11px] text-slate-500 mt-0.5">{rep.notes}</p>}
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant="blue">{rep.reportType}</Badge>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-800">{rep.generatedDate}</p>
                      <p className="text-[11px] text-slate-500">{rep.generatedBy}</p>
                    </td>
                    <td className="py-3 px-3 text-[11px] text-slate-600">
                      <span className="font-bold text-slate-800">{rep.summary?.occupancyRate ?? 0}%</span> Occ •{' '}
                      <span className="font-bold text-emerald-700">{rep.summary?.totalResidents ?? 0}</span> Res •{' '}
                      <span>{rep.summary?.resolvedComplaints ?? 0}/{rep.summary?.totalComplaints ?? 0} Tickets</span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <PillButton
                          variant="outline"
                          size="sm"
                          icon={<FileDown className="w-3.5 h-3.5" />}
                          onClick={() => downloadPdfSummary(rep)}
                        >
                          PDF
                        </PillButton>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedReport(rep._id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                          title="Delete Snapshot"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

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
              {blockNames.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    No hostel blocks recorded in database yet.
                  </td>
                </tr>
              ) : (
                blockNames.map((blkName, idx) => {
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
                      <td className="py-3 px-3 text-[#078653] font-bold">{vacB}</td>
                      <td className="py-3 px-3 font-mono text-slate-600">{curfew}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </ElevatedCard>

      {/* Modal: Save Audit Report Snapshot to MongoDB */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">Save Hostel Audit Report</h3>
                <p className="text-xs text-slate-500">Persist live hostel metrics & remarks to backend database</p>
              </div>
              <button type="button" onClick={() => setShowSaveModal(false)} className="p-1 text-slate-400 hover:text-slate-700 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSnapshot} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Report Title *</label>
                <input
                  type="text"
                  required
                  placeholder={`e.g. Monthly Hostel Audit — ${new Date().toISOString().split('T')[0]}`}
                  value={reportForm.title}
                  onChange={(e) => setReportForm({ ...reportForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Report Category</label>
                  <select
                    value={reportForm.reportType}
                    onChange={(e) => setReportForm({ ...reportForm, reportType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="FULL_AUDIT">Full Hostel Audit</option>
                    <option value="OCCUPANCY">Occupancy Summary</option>
                    <option value="ATTENDANCE">Curfew Attendance</option>
                    <option value="OUTPASS">Gate Outpasses</option>
                    <option value="MAINTENANCE">Maintenance Log</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Block Scope</label>
                  <select
                    value={reportForm.blockFilter}
                    onChange={(e) => setReportForm({ ...reportForm, blockFilter: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="ALL">All Hostel Blocks</option>
                    {blockNames.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Audit Remarks / Notes</label>
                <textarea
                  rows={2}
                  placeholder="Observations on occupancy, night roll calls, or facility repairs..."
                  value={reportForm.notes}
                  onChange={(e) => setReportForm({ ...reportForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowSaveModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={savingReport}>
                  {savingReport ? 'Saving...' : 'Save to Database'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default HostelReportsPage;


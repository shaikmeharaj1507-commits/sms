import React, { useState, useEffect, useCallback } from 'react';
import { jsPDF } from 'jspdf';
import { drawPdfTable, stampPdfFooters } from '../../utils/pdfTable';
import { getActiveInstitutionBranding, tryAddLogoToPdf } from '../../utils/receiptPdf';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  TrendingUp,
  Download,
  Calendar,
  Users,
  IndianRupee,
  GraduationCap,
  FileSpreadsheet,
  Loader2,
  Library,
  Home,
  Bus,
  UserPlus,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const ReportsAnalyticsPage: React.FC = () => {
  const y = new Date().getFullYear();
  const [selectedPeriod, setSelectedPeriod] = useState(`Academic Year ${y}-${String(y + 1).slice(-2)}`);
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<any>({
    totalRevenue: 0,
    totalDues: 0,
    totalExpenses: 0,
    netBalance: 0,
    collectionRate: 0,
    totalStudents: 0,
    dayScholarsCount: 0,
    hostelStudentsCount: 0,
    totalFaculty: 0,
    totalAllocations: 0,
    totalAssignments: 0,
    totalExams: 0,
    totalRoutes: 0,
    totalBooks: 0,
    totalBookCopies: 0,
    totalIssuedBooks: 0,
    totalOverdueBooks: 0,
    totalHostelBeds: 0,
    occupiedHostelBeds: 0,
    activeHostelResidents: 0,
    totalAdmissions: 0,
    acceptedAdmissions: 0,
    totalLeaves: 0,
    pendingLeaves: 0,
    approvedLeaves: 0,
    approvedParentsCount: 0,
    pendingParentsCount: 0,
    parentMessagesCount: 0,
    totalNotices: 0,
    totalEvents: 0,
    avgGpa: 0,
    attendanceRate: 0,
    attendanceBreakdown: { totalSessions: 0, present: 0, late: 0, absent: 0 },
    streamDistribution: [],
    budgetBreakdown: [],
    roleSummaries: [],
    analyticsCharts: { financialComparison: [], moduleActivity: [] },
  });

  const fetchAllAnalytics = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [analRes, setRes] = await Promise.allSettled([
        API.get('/admin/analytics'),
        API.get('/admin/settings'),
      ]);
      if (analRes.status === 'fulfilled' && analRes.value.data?.data) {
        setAnalytics((prev: any) => ({ ...prev, ...analRes.value.data.data }));
      }
      if (setRes.status === 'fulfilled' && setRes.value.data?.data?.academicYear) {
        setSelectedPeriod(`Academic Session ${setRes.value.data.data.academicYear}`);
      }
    } catch (err) {
      console.error('Error loading analytics:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllAnalytics();
    const handleFocus = () => fetchAllAnalytics(true);
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchAllAnalytics]);

  useRealtimeSync(
    ['student_updated', 'finance_updated', 'hostel_updated', 'allocation_updated', 'attendance_updated', 'leave_updated', 'exam_updated', 'notice_updated', 'event_updated'],
    () => {
      fetchAllAnalytics(true);
    }
  );

  const reportPacks = [
    {
      title: 'Financial Comprehensive Statement (Accountant Synced INR)',
      category: 'FINANCE',
      description: `Collections (₹${(analytics.totalRevenue || 0).toLocaleString('en-IN')}), pending dues (₹${(analytics.totalDues || 0).toLocaleString('en-IN')}), and expenses (₹${(analytics.totalExpenses || 0).toLocaleString('en-IN')}).`,
      pdfSummary: `Collections (Rs. ${(analytics.totalRevenue || 0).toLocaleString('en-IN')}), pending dues (Rs. ${(analytics.totalDues || 0).toLocaleString('en-IN')}), and expenses (Rs. ${(analytics.totalExpenses || 0).toLocaleString('en-IN')}).`,
      lastGenerated: new Date().toISOString().split('T')[0],
      format: 'PDF',
    },
    {
      title: 'Academic Performance, Faculty & Examination Summary',
      category: 'ACADEMICS',
      description: `${analytics.totalFaculty} active faculty, ${analytics.totalAllocations} allocations, ${analytics.totalExams} exams, and average GPA ${analytics.avgGpa || 0}/10.`,
      pdfSummary: `${analytics.totalFaculty} active faculty, ${analytics.totalAllocations} allocations, ${analytics.totalExams} exams, and average GPA ${analytics.avgGpa || 0}/10.`,
      lastGenerated: new Date().toISOString().split('T')[0],
      format: 'PDF',
    },
    {
      title: 'Students, Parents, Hostel & Transport Summary',
      category: 'STUDENTS',
      description: `${analytics.totalStudents} students (${analytics.dayScholarsCount} Day Scholars, ${analytics.hostelStudentsCount} Hostel), ${analytics.approvedParentsCount} linked parents, ${analytics.activeHostelResidents} hostel residents.`,
      pdfSummary: `${analytics.totalStudents} students (${analytics.dayScholarsCount} Day Scholars, ${analytics.hostelStudentsCount} Hostel), ${analytics.approvedParentsCount} linked parents, ${analytics.activeHostelResidents} hostel residents.`,
      lastGenerated: new Date().toISOString().split('T')[0],
      format: 'PDF',
    },
    {
      title: 'Campus Attendance, Library, Leaves & Admissions Report',
      category: 'OPERATIONS',
      description: `${analytics.attendanceRate}% attendance across ${analytics.attendanceBreakdown?.totalSessions || 0} records, ${analytics.totalBooks} library books, ${analytics.totalLeaves} leave applications, ${analytics.totalAdmissions} admissions.`,
      pdfSummary: `${analytics.attendanceRate}% attendance across ${analytics.attendanceBreakdown?.totalSessions || 0} records, ${analytics.totalBooks} library books, ${analytics.totalLeaves} leave applications, ${analytics.totalAdmissions} admissions.`,
      lastGenerated: new Date().toISOString().split('T')[0],
      format: 'PDF',
    },
  ];

  const handleDownloadReportPdf = (packTitle: string, category: string, pdfSummary: string) => {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const branding = getActiveInstitutionBranding();

    const drawBanner = () => {
      pdf.setFillColor(5, 150, 105);
      pdf.rect(0, 0, 210, 25, 'F');
      const hasLogo = tryAddLogoToPdf(pdf, branding.logo, 14, 3.5, 18, 18);
      const centerX = hasLogo ? 114 : 105;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(13);
      pdf.setTextColor(255, 255, 255);
      pdf.text(`${String(branding.name || 'CAMPUS INSTITUTION').toUpperCase()} - INSTITUTIONAL REPORT`, centerX, 11, {
        align: 'center',
        maxWidth: hasLogo ? 142 : 180,
      });
      pdf.setFontSize(9);
      pdf.setFont('helvetica', 'normal');
      pdf.text(`${packTitle} | ${selectedPeriod}`, centerX, 18.5, {
        align: 'center',
        maxWidth: hasLogo ? 142 : 180,
      });
      return 31;
    };

    const y = drawBanner();
    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(51, 65, 85);
    pdf.text(`Category: ${category} | Generated: ${new Date().toLocaleDateString('en-IN')}`, 15, y);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(71, 85, 105);
    const wrappedSummary = pdf.splitTextToSize(pdfSummary, 180) as string[];
    pdf.text(wrappedSummary, 15, y + 6);

    const metrics = [
      ['Students Enrolled (Day Scholar / Hostel)', `${analytics.totalStudents} (${analytics.dayScholarsCount} / ${analytics.hostelStudentsCount})`],
      ['Parents Linked / Messages Exchanged', `${analytics.approvedParentsCount} Approved / ${analytics.parentMessagesCount} Messages`],
      ['Faculty Members / Allocations / Exams', `${analytics.totalFaculty} Faculty / ${analytics.totalAllocations} Slots / ${analytics.totalExams} Exams`],
      ['Net Fee Collections (Accountant Role)', `Rs. ${(analytics.totalRevenue || 0).toLocaleString('en-IN')}`],
      ['Pending Fee Dues (INR)', `Rs. ${(analytics.totalDues || 0).toLocaleString('en-IN')}`],
      ['Approved Expenditures (INR)', `Rs. ${(analytics.totalExpenses || 0).toLocaleString('en-IN')} (${analytics.collectionRate}% collection)`],
      ['Campus Attendance Rate', `${analytics.attendanceRate}% (${analytics.attendanceBreakdown?.totalSessions || 0} logged records)`],
      ['Library Inventory (Titles / Copies / Issued)', `${analytics.totalBooks} / ${analytics.totalBookCopies} / ${analytics.totalIssuedBooks} Issued`],
      ['Hostel Residents & Beds Occupied', `${analytics.activeHostelResidents} Active (${analytics.occupiedHostelBeds}/${analytics.totalHostelBeds} beds)`],
      ['Leave Approvals & Admissions Pipeline', `${analytics.pendingLeaves} Pending Leaves | ${analytics.acceptedAdmissions}/${analytics.totalAdmissions} Admissions`],
      ['Transport Routes & Notices / Events', `${analytics.totalRoutes} Routes | ${analytics.totalNotices} Notices | ${analytics.totalEvents} Events`],
    ];

    drawPdfTable(pdf, {
      startY: y + 6 + wrappedSummary.length * 4.5 + 4,
      marginX: 15,
      tableWidth: 180,
      columns: [
        { header: 'Institutional Metric', width: 102, align: 'left', bold: true },
        { header: 'Live Database Value', width: 78, align: 'right', bold: true },
      ],
      rows: metrics,
      headerFillColor: [15, 23, 42],
      zebraFillColor: [248, 250, 252],
      fontSize: 8.5,
      cellPaddingX: 3,
      cellPaddingY: 3,
      onNewPage: () => drawBanner(),
    });

    stampPdfFooters(pdf, '100% Real-Time MongoDB Snapshot - Edu Sync AI', 15);
    pdf.save(`${packTitle.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
  };

  const handleExportCustomCSV = () => {
    const csvRows = [
      ['Role / Module', 'Primary Metric', 'Secondary Detail', 'Live Status'],
      ...(analytics.roleSummaries || []).map((r: any) => [r.role, r.primaryMetric, r.secondaryMetric, r.status]),
    ];
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      csvRows.map((row: any[]) => row.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `All_Roles_Live_Analytics_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const financialChartData = analytics.analyticsCharts?.financialComparison || [];
  const moduleChartData = analytics.analyticsCharts?.moduleActivity || [];
  const roleSummaries = analytics.roleSummaries || [];

  return (
    <div className="space-y-6 pb-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Reports & Multi-Role Analytics Studio</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <ShieldCheck className="w-3 h-3 text-emerald-600" /> Live All-Role DB
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Original real-time database metrics aggregated dynamically across Students, Parents, Teachers, Accountant, Librarian, Warden & Principal
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton variant="outline" size="sm" icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />} onClick={() => fetchAllAnalytics(false)}>
            Refresh
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<Calendar className="w-4 h-4" />}>
            {selectedPeriod}
          </PillButton>
          <PillButton variant="green" size="sm" icon={<FileSpreadsheet className="w-4 h-4" />} onClick={handleExportCustomCSV}>
            Export CSV Snapshot
          </PillButton>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" /> Computing real-time metrics across all institutional roles...
        </div>
      ) : (
        <>
          {/* Primary Executive KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <ElevatedCard hoverable={false} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">Total Fee Collections</span>
                <IndianRupee className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">₹{(analytics.totalRevenue || 0).toLocaleString('en-IN')}</p>
              <p className="text-[11px] font-semibold text-emerald-600 mt-1">
                {analytics.collectionRate}% collection · Pending: ₹{(analytics.totalDues || 0).toLocaleString('en-IN')}
              </p>
            </ElevatedCard>

            <ElevatedCard hoverable={false} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">Students, Parents & Faculty</span>
                <Users className="w-4 h-4 text-[#078653]" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">{analytics.totalStudents} Students</p>
              <p className="text-[11px] font-semibold text-[#078653] mt-1">
                {analytics.totalFaculty} Faculty · {analytics.approvedParentsCount} Linked Parents
              </p>
            </ElevatedCard>

            <ElevatedCard hoverable={false} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">Academic & Exams</span>
                <GraduationCap className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">{analytics.avgGpa || 0} / 10 GPA</p>
              <p className="text-[11px] font-semibold text-emerald-600 mt-1">
                {analytics.totalExams || 0} Scheduled Exams · {analytics.totalAllocations || 0} Allocations
              </p>
            </ElevatedCard>

            <ElevatedCard hoverable={false} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">Campus Attendance</span>
                <TrendingUp className="w-4 h-4 text-[#078653]" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">
                {analytics.attendanceBreakdown?.totalSessions > 0 ? `${analytics.attendanceRate}% Overall` : 'No Sessions Yet'}
              </p>
              <p className="text-[11px] font-semibold text-slate-500 mt-1">
                {analytics.attendanceBreakdown?.totalSessions || 0} live attendance records
              </p>
            </ElevatedCard>
          </div>

          {/* Secondary Cross-Module Live Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <ElevatedCard hoverable={false} className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <Library className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Librarian Role</span>
                  <span className="text-sm font-black text-slate-900">{analytics.totalBooks || 0} Catalog Titles</span>
                  <span className="text-[11px] text-slate-500 block">{analytics.totalIssuedBooks || 0} issued • {analytics.totalOverdueBooks || 0} overdue</span>
                </div>
              </div>
            </ElevatedCard>

            <ElevatedCard hoverable={false} className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                  <Home className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Hostel Warden Role</span>
                  <span className="text-sm font-black text-slate-900">{analytics.activeHostelResidents || 0} Residents ({analytics.occupiedHostelBeds || 0}/{analytics.totalHostelBeds || 0} Beds)</span>
                  <span className="text-[11px] text-slate-500 block">{analytics.activeOutpassesCount || 0} active outpasses</span>
                </div>
              </div>
            </ElevatedCard>

            <ElevatedCard hoverable={false} className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Bus className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Transport & Events</span>
                  <span className="text-sm font-black text-slate-900">{analytics.totalRoutes || 0} Bus Routes</span>
                  <span className="text-[11px] text-slate-500 block">{analytics.totalNotices || 0} notices • {analytics.totalEvents || 0} events</span>
                </div>
              </div>
            </ElevatedCard>

            <ElevatedCard hoverable={false} className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#078653] flex items-center justify-center shrink-0">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Admissions & Leaves</span>
                  <span className="text-sm font-black text-slate-900">{analytics.totalAdmissions || 0} Admissions</span>
                  <span className="text-[11px] text-slate-500 block">{analytics.pendingLeaves || 0} pending leaves • {analytics.acceptedAdmissions || 0} enrolled</span>
                </div>
              </div>
            </ElevatedCard>
          </div>

          {/* Live Recharts Analytics Computed from Original Multi-Role DB Data */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ElevatedCard
              hoverable={false}
              title="Accountant Financial Overview (INR)"
              subtitle="Fee collections, pending dues, expenses, and operating surplus"
            >
              <div className="h-64 mt-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={financialChartData}>
                    <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                    <YAxis stroke="#94A3B8" fontSize={11} />
                    <Tooltip formatter={(val: any) => `₹${Number(val || 0).toLocaleString('en-IN')}`} />
                    <Bar dataKey="amount" fill="#10B981" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ElevatedCard>

            <ElevatedCard
              hoverable={false}
              title="All-Role Institutional Volume Analytics"
              subtitle="Live entity counts across every campus role & module"
            >
              <div className="h-64 mt-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={moduleChartData}>
                    <XAxis dataKey="module" stroke="#94A3B8" fontSize={11} />
                    <YAxis allowDecimals={false} stroke="#94A3B8" fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#078653" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ElevatedCard>
          </div>

          {/* Original Cross-Role Data Table */}
          <ElevatedCard
            hoverable={false}
            title="Original Multi-Role Live Database Summary"
            subtitle="Real-time records pulled directly from every active portal collection"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Role / Campus Unit</th>
                    <th className="py-3 px-4">Primary Live Metric</th>
                    <th className="py-3 px-4">Operational Breakdown</th>
                    <th className="py-3 px-4 text-right">Status Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roleSummaries.map((row: any, idx: number) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-black text-slate-900">{row.role}</td>
                      <td className="py-3 px-4 font-bold text-emerald-700">{row.primaryMetric}</td>
                      <td className="py-3 px-4 text-slate-600">{row.secondaryMetric}</td>
                      <td className="py-3 px-4 text-right">
                        <Badge variant="blue" size="sm">{row.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ElevatedCard>

          {/* Grade & Expenditure Progress Bars */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ElevatedCard hoverable={false} className="p-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Student Enrollment by Grade / Class</h3>
                  <p className="text-xs text-slate-500">Live distribution from enrolled student records</p>
                </div>
                <Badge variant="blue" size="sm">Demographics</Badge>
              </div>

              <div className="pt-4 space-y-3 text-xs">
                {analytics.streamDistribution.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">No student enrollments recorded yet.</p>
                ) : (
                  analytics.streamDistribution.map((item: any, idx: number) => (
                    <div key={idx}>
                      <div className="flex justify-between font-bold mb-1">
                        <span className="text-slate-700">{item.label}</span>
                        <span className="text-slate-900">{item.count} Students ({item.percentage}%)</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                        <div className="bg-gradient-to-r from-emerald-500 to-[#292D32] h-2.5 rounded-full" style={{ width: `${item.percentage}%` }}></div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </ElevatedCard>

            <ElevatedCard hoverable={false} className="p-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Institutional Expenditure Breakdown (INR)</h3>
                  <p className="text-xs text-slate-500">Live spending distribution from Accountant expense vouchers</p>
                </div>
                <Badge variant="green" size="sm">Financials</Badge>
              </div>

              <div className="pt-4 space-y-3 text-xs">
                {analytics.budgetBreakdown.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">No expense vouchers logged yet.</p>
                ) : (
                  analytics.budgetBreakdown.map((item: any, idx: number) => (
                    <div key={idx}>
                      <div className="flex justify-between font-bold mb-1">
                        <span className="text-slate-700">{item.label}</span>
                        <span className="text-slate-900">₹{(item.amount || 0).toLocaleString('en-IN')} ({item.percentage}%)</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                        <div className="bg-emerald-600 h-2.5 rounded-full" style={{ width: `${item.percentage}%` }}></div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </ElevatedCard>
          </div>
        </>
      )}

      {/* Official Report Packs */}
      <ElevatedCard hoverable={false} className="overflow-hidden p-0">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Official Institutional Report Packs</h3>
          <span className="text-xs font-semibold text-slate-500">Live Board-Ready PDF Reports (INR)</span>
        </div>

        <div className="divide-y divide-slate-100">
          {reportPacks.map((pack, idx) => (
            <div key={idx} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-black text-slate-900">{pack.title}</h4>
                  <Badge variant={pack.category === 'FINANCE' ? 'green' : pack.category === 'ACADEMICS' ? 'blue' : 'amber'}>
                    {pack.category}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500">{pack.description}</p>
                <p className="text-[11px] text-slate-400">
                  Generated: {pack.lastGenerated} &bull; Format: {pack.format}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <PillButton
                  variant="outline"
                  size="sm"
                  icon={<Download className="w-3.5 h-3.5" />}
                  onClick={() => handleDownloadReportPdf(pack.title, pack.category, pack.pdfSummary)}
                >
                  Download PDF
                </PillButton>
              </div>
            </div>
          ))}
        </div>
      </ElevatedCard>
    </div>
  );
};

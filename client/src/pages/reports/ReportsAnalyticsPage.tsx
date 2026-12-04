import React, { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';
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
  UserPlus
} from 'lucide-react';
import API from '../../services/api';

export const ReportsAnalyticsPage: React.FC = () => {
  const y = new Date().getFullYear();
  const [selectedPeriod, setSelectedPeriod] = useState(`Academic Year ${y}-${String(y + 1).slice(-2)}`);
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<any>({
    totalRevenue: 0,
    totalDues: 0,
    totalExpenses: 0,
    collectionRate: 0,
    totalStudents: 0,
    totalFaculty: 0,
    totalRoutes: 0,
    totalBooks: 0,
    totalIssuedBooks: 0,
    totalOverdueBooks: 0,
    totalHostelBeds: 0,
    occupiedHostelBeds: 0,
    totalAdmissions: 0,
    acceptedAdmissions: 0,
    totalNotices: 0,
    totalEvents: 0,
    avgGpa: 0,
    attendanceRate: 0,
    attendanceBreakdown: { totalSessions: 0, present: 0, late: 0, absent: 0 },
    streamDistribution: [],
    budgetBreakdown: [],
  });

  useEffect(() => {
    const fetchAllAnalytics = async () => {
      setLoading(true);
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
        setLoading(false);
      }
    };
    fetchAllAnalytics();
  }, []);

  const reportPacks = [
    {
      title: 'Annual Financial Comprehensive Audit (INR)',
      category: 'FINANCE',
      description: `Fee collections (₹${(analytics.totalRevenue || 0).toLocaleString()}), pending dues (₹${(analytics.totalDues || 0).toLocaleString()}), and expenses (₹${(analytics.totalExpenses || 0).toLocaleString()}).`,
      pdfSummary: `Fee collections (Rs. ${(analytics.totalRevenue || 0).toLocaleString()}), pending dues (Rs. ${(analytics.totalDues || 0).toLocaleString()}), and expenses (Rs. ${(analytics.totalExpenses || 0).toLocaleString()}).`,
      lastGenerated: new Date().toISOString().split('T')[0],
      format: 'PDF',
    },
    {
      title: 'Institutional Academic Performance & Results',
      category: 'ACADEMICS',
      description: `Cumulative GPA (${analytics.avgGpa || 0}/10) across evaluated examination scorecards with ${analytics.totalFaculty} active faculty members.`,
      pdfSummary: `Cumulative GPA (${analytics.avgGpa || 0}/10) across evaluated examination scorecards with ${analytics.totalFaculty} active faculty members.`,
      lastGenerated: new Date().toISOString().split('T')[0],
      format: 'PDF',
    },
    {
      title: 'Student Enrollment, Hostel & Transport Summary',
      category: 'STUDENTS',
      description: `${analytics.totalStudents} enrolled students, ${analytics.occupiedHostelBeds || 0}/${analytics.totalHostelBeds || 0} hostel beds occupied, and ${analytics.totalRoutes || 0} transport routes.`,
      pdfSummary: `${analytics.totalStudents} enrolled students, ${analytics.occupiedHostelBeds || 0}/${analytics.totalHostelBeds || 0} hostel beds occupied, and ${analytics.totalRoutes || 0} transport routes.`,
      lastGenerated: new Date().toISOString().split('T')[0],
      format: 'PDF',
    },
    {
      title: 'Regulatory Attendance & Library Compliance Audit',
      category: 'COMPLIANCE',
      description: `Campus attendance rate (${analytics.attendanceRate}% across ${analytics.attendanceBreakdown?.totalSessions || 0} logged sessions) & ${analytics.totalBooks || 0} library catalog volumes.`,
      pdfSummary: `Campus attendance rate (${analytics.attendanceRate}% across ${analytics.attendanceBreakdown?.totalSessions || 0} logged sessions) and ${analytics.totalBooks || 0} library catalog volumes.`,
      lastGenerated: new Date().toISOString().split('T')[0],
      format: 'PDF',
    },
  ];

  const handleDownloadReportPdf = (packTitle: string, category: string, pdfSummary: string) => {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    pdf.setFillColor(16, 185, 129);
    pdf.rect(0, 0, 210, 10, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.setTextColor(15, 23, 42);
    pdf.text('INSTITUTIONAL EXECUTIVE REPORT (INR)', 105, 25, { align: 'center' });

    pdf.setFontSize(12);
    pdf.setTextColor(5, 150, 105);
    pdf.text(packTitle, 105, 34, { align: 'center' });

    pdf.setDrawColor(226, 232, 240);
    pdf.line(20, 40, 190, 40);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(71, 85, 105);
    pdf.text(`Category: ${category} | Period: ${selectedPeriod}`, 25, 50);
    pdf.text(`Summary: ${pdfSummary}`, 25, 58, { maxWidth: 160 });

    const metrics = [
      ['Total Enrolled Students', String(analytics.totalStudents)],
      ['Active Faculty Members', String(analytics.totalFaculty)],
      ['Total Net Fee Collections (INR)', `Rs. ${(analytics.totalRevenue || 0).toLocaleString()}`],
      ['Pending Fee Receivables (INR)', `Rs. ${(analytics.totalDues || 0).toLocaleString()}`],
      ['Total Recorded Expenses (INR)', `Rs. ${(analytics.totalExpenses || 0).toLocaleString()}`],
      ['Fee Collection Efficiency', `${analytics.collectionRate}%`],
      ['Average Academic GPA', `${analytics.avgGpa} / 10`],
      ['Campus Attendance Rate', `${analytics.attendanceRate}% (${analytics.attendanceBreakdown?.totalSessions || 0} sessions)`],
      ['Library Books & Issued', `${analytics.totalBooks || 0} Titles (${analytics.totalIssuedBooks || 0} on loan)`],
      ['Hostel Occupancy', `${analytics.occupiedHostelBeds || 0} / ${analytics.totalHostelBeds || 0} beds`],
      ['Active Admissions Applications', `${analytics.totalAdmissions || 0} (${analytics.acceptedAdmissions || 0} accepted)`],
    ];

    let y = 76;
    metrics.forEach(([k, v]) => {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(25, y - 5, 160, 10, 'F');
      pdf.setFont('helvetica', 'bold');
      pdf.setTextColor(71, 85, 105);
      pdf.text(k, 30, y + 1);
      pdf.setTextColor(15, 23, 42);
      pdf.text(v, 130, y + 1);
      y += 12;
    });

    pdf.save(`${packTitle.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
  };

  const handleExportCustomCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Metric,Value\n' +
      `"Total Students","${analytics.totalStudents}"\n` +
      `"Total Faculty","${analytics.totalFaculty}"\n` +
      `"Total Revenue (INR)","₹${analytics.totalRevenue}"\n` +
      `"Pending Dues (INR)","₹${analytics.totalDues}"\n` +
      `"Total Expenses (INR)","₹${analytics.totalExpenses}"\n` +
      `"Collection Rate","${analytics.collectionRate}%"\n` +
      `"Attendance Rate","${analytics.attendanceRate}%"\n` +
      `"Average GPA","${analytics.avgGpa}"\n` +
      `"Library Books","${analytics.totalBooks || 0}"\n` +
      `"Hostel Occupancy","${analytics.occupiedHostelBeds || 0} / ${analytics.totalHostelBeds || 0}"\n` +
      `"Admissions Total","${analytics.totalAdmissions || 0}"\n`;
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `Institutional_Analytics_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Institutional Reports & Analytics Studio</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Executive cross-module intelligence computed in real time from MongoDB collections (INR ₹)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <PillButton variant="outline" size="sm" icon={<Calendar className="w-4 h-4" />}>
            {selectedPeriod}
          </PillButton>
          <PillButton variant="green" size="sm" icon={<FileSpreadsheet className="w-4 h-4" />} onClick={handleExportCustomCSV}>
            Export CSV Snapshot
          </PillButton>
        </div>
      </div>

      {/* High-Level Executive Metrics */}
      {loading ? (
        <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" /> Computing real-time database metrics...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <ElevatedCard hoverable={false} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">Total Net Revenue</span>
                <IndianRupee className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">₹{(analytics.totalRevenue || 0).toLocaleString()}</p>
              <p className="text-[11px] font-semibold text-emerald-600 mt-1">
                {analytics.collectionRate}% collection rate • Pending: ₹{(analytics.totalDues || 0).toLocaleString()}
              </p>
            </ElevatedCard>

            <ElevatedCard hoverable={false} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">Students & Faculty</span>
                <Users className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">{analytics.totalStudents} Students</p>
              <p className="text-[11px] font-semibold text-blue-600 mt-1">{analytics.totalFaculty} Active Faculty</p>
            </ElevatedCard>

            <ElevatedCard hoverable={false} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">Average Academic GPA</span>
                <GraduationCap className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">{analytics.avgGpa || 0} / 10</p>
              <p className="text-[11px] font-semibold text-emerald-600 mt-1">Live Exam Gradebook Average</p>
            </ElevatedCard>

            <ElevatedCard hoverable={false} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase">Campus Attendance</span>
                <TrendingUp className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">
                {analytics.attendanceBreakdown?.totalSessions > 0 ? `${analytics.attendanceRate}% Overall` : 'No Sessions Yet'}
              </p>
              <p className="text-[11px] font-semibold text-slate-500 mt-1">
                {analytics.attendanceBreakdown?.totalSessions || 0} attendance entries logged
              </p>
            </ElevatedCard>
          </div>

          {/* Secondary Cross-Module Real-Time Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <ElevatedCard hoverable={false} className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <Library className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Library Repository</span>
                  <span className="text-sm font-black text-slate-900">{analytics.totalBooks || 0} Catalog Titles</span>
                  <span className="text-[11px] text-slate-500 block">{analytics.totalIssuedBooks || 0} active loans • {analytics.totalOverdueBooks || 0} overdue</span>
                </div>
              </div>
            </ElevatedCard>

            <ElevatedCard hoverable={false} className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                  <Home className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Hostel Occupancy</span>
                  <span className="text-sm font-black text-slate-900">{analytics.occupiedHostelBeds || 0} / {analytics.totalHostelBeds || 0} Beds</span>
                  <span className="text-[11px] text-slate-500 block">Real-time room inventory</span>
                </div>
              </div>
            </ElevatedCard>

            <ElevatedCard hoverable={false} className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Bus className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Transport Fleet</span>
                  <span className="text-sm font-black text-slate-900">{analytics.totalRoutes || 0} Active Routes</span>
                  <span className="text-[11px] text-slate-500 block">{analytics.totalNotices || 0} notices • {analytics.totalEvents || 0} events</span>
                </div>
              </div>
            </ElevatedCard>

            <ElevatedCard hoverable={false} className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Admissions Pipeline</span>
                  <span className="text-sm font-black text-slate-900">{analytics.totalAdmissions || 0} Applications</span>
                  <span className="text-[11px] text-slate-500 block">{analytics.acceptedAdmissions || 0} offers accepted</span>
                </div>
              </div>
            </ElevatedCard>
          </div>

          {/* Analytics Visual Breakdown Cards */}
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
                        <div className="bg-gradient-to-r from-emerald-500 to-blue-600 h-2.5 rounded-full" style={{ width: `${item.percentage}%` }}></div>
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
                  <p className="text-xs text-slate-500">Live spending distribution from finance expense vouchers</p>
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
                        <span className="text-slate-900">₹{(item.amount || 0).toLocaleString()} ({item.percentage}%)</span>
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

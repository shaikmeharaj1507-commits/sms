import React, { useState } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  TrendingUp,
  Download,
  Calendar,
  Users,
  DollarSign,
  GraduationCap,
  FileSpreadsheet
} from 'lucide-react';

export const ReportsAnalyticsPage: React.FC = () => {
  const [selectedPeriod] = useState('Academic Year 2026-27');

  const reportPacks = [
    { title: 'Annual Financial Comprehensive Audit', category: 'FINANCE', description: 'Complete fee collection, dues aging breakdown, expense vouchers and vendor payments ledger.', pages: 42, lastGenerated: '2026-10-31', format: 'PDF & Excel' },
    { title: 'Institutional Academic Performance & Results', category: 'ACADEMICS', description: 'Subject-wise grade distributions, board examination pass rates, distinction honor lists.', pages: 28, lastGenerated: '2026-10-25', format: 'PDF & CSV' },
    { title: 'Faculty Workload & Departmental Evaluation', category: 'FACULTY', description: 'Weekly instructional period distribution, syllabus completion tracking, and leave analysis.', pages: 18, lastGenerated: '2026-10-20', format: 'PDF' },
    { title: 'Student Enrollment, Demographics & Retention', category: 'STUDENTS', description: 'Stream-wise student enrollment ratios, gender parity index, and transport/hostel utilization.', pages: 35, lastGenerated: '2026-10-15', format: 'PDF & Excel' },
    { title: 'Regulatory Compliance & Biometric Attendance Audit', category: 'COMPLIANCE', description: 'Statutory compliance verification, attendance defalcation logs, and parent communication records.', pages: 24, lastGenerated: '2026-10-10', format: 'PDF' },
  ];

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Institutional Reports & Analytics Studio</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Executive cross-module intelligence, data visualizations, and statutory compliance audit packs
          </p>
        </div>

        <div className="flex items-center gap-3">
          <PillButton variant="outline" size="sm" icon={<Calendar className="w-4 h-4" />}>
            {selectedPeriod}
          </PillButton>
          <PillButton variant="green" size="sm" icon={<FileSpreadsheet className="w-4 h-4" />}>
            Generate Custom Report
          </PillButton>
        </div>
      </div>

      {/* High-Level Executive Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Total Net Revenue</span>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">₹1.84 Crore</p>
          <p className="text-[11px] font-semibold text-emerald-600 mt-1">94.2% collection rate</p>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Total Students</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">1,240 Enrolled</p>
          <p className="text-[11px] font-semibold text-blue-600 mt-1">+14% vs previous year</p>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Average Academic GPA</span>
            <GraduationCap className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">8.6 / 10</p>
          <p className="text-[11px] font-semibold text-emerald-600 mt-1">Distinction band</p>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Campus Attendance</span>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">93.8% Overall</p>
          <p className="text-[11px] font-semibold text-slate-500 mt-1">Faculty & students</p>
        </ElevatedCard>
      </div>

      {/* Analytics Visual Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ElevatedCard hoverable={false} className="p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Student Enrollment by Grade Streams</h3>
              <p className="text-xs text-slate-500">Distribution across primary, middle, and senior secondary</p>
            </div>
            <Badge variant="blue" size="sm">Demographics</Badge>
          </div>

          <div className="pt-4 space-y-3 text-xs">
            <div>
              <div className="flex justify-between font-bold mb-1">
                <span className="text-slate-700">Senior Secondary — Science Stream</span>
                <span className="text-slate-900">380 Students (30.6%)</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div className="bg-gradient-to-r from-emerald-500 to-emerald-600 h-2.5 rounded-full" style={{ width: '30.6%' }}></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between font-bold mb-1">
                <span className="text-slate-700">Senior Secondary — Commerce Stream</span>
                <span className="text-slate-900">290 Students (23.4%)</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div className="bg-gradient-to-r from-blue-500 to-blue-600 h-2.5 rounded-full" style={{ width: '23.4%' }}></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between font-bold mb-1">
                <span className="text-slate-700">Secondary School (Grades 9 & 10)</span>
                <span className="text-slate-900">340 Students (27.4%)</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div className="bg-gradient-to-r from-indigo-500 to-indigo-600 h-2.5 rounded-full" style={{ width: '27.4%' }}></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between font-bold mb-1">
                <span className="text-slate-700">Middle School (Grades 6 - 8)</span>
                <span className="text-slate-900">230 Students (18.6%)</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div className="bg-gradient-to-r from-amber-500 to-amber-600 h-2.5 rounded-full" style={{ width: '18.6%' }}></div>
              </div>
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Annual Budget Allocation & Spending</h3>
              <p className="text-xs text-slate-500">Resource distribution across institutional expenditure heads</p>
            </div>
            <Badge variant="green" size="sm">Financials</Badge>
          </div>

          <div className="pt-4 space-y-3 text-xs">
            <div>
              <div className="flex justify-between font-bold mb-1">
                <span className="text-slate-700">Faculty & Instructional Salaries</span>
                <span className="text-slate-900">₹1.42 Cr / Month (62%)</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div className="bg-emerald-600 h-2.5 rounded-full" style={{ width: '62%' }}></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between font-bold mb-1">
                <span className="text-slate-700">Laboratory & Computer Tech Infrastructure</span>
                <span className="text-slate-900">₹32 Lakhs / Year (14%)</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div className="bg-blue-600 h-2.5 rounded-full" style={{ width: '14%' }}></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between font-bold mb-1">
                <span className="text-slate-700">Transport Fleet & Campus Operations</span>
                <span className="text-slate-900">₹26 Lakhs / Year (12%)</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div className="bg-amber-500 h-2.5 rounded-full" style={{ width: '12%' }}></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between font-bold mb-1">
                <span className="text-slate-700">Library, Journals & Academic Events</span>
                <span className="text-slate-900">₹18 Lakhs / Year (12%)</span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div className="bg-indigo-500 h-2.5 rounded-full" style={{ width: '12%' }}></div>
              </div>
            </div>
          </div>
        </ElevatedCard>
      </div>

      {/* Pre-Generated Audit & Comprehensive Report Packs */}
      <ElevatedCard hoverable={false} className="overflow-hidden p-0">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Official Institutional Report Packs</h3>
          <span className="text-xs font-semibold text-slate-500">Board-Ready Audit Documents</span>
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
                  {pack.pages} Pages &bull; Last Generated: {pack.lastGenerated} &bull; Formats: {pack.format}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <PillButton variant="outline" size="sm" icon={<Download className="w-3.5 h-3.5" />}>
                  Download Pack
                </PillButton>
              </div>
            </div>
          ))}
        </div>
      </ElevatedCard>
    </div>
  );
};

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Search,
  Plus
} from 'lucide-react';

export const AdmissionsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [applications, setApplications] = useState([
    { id: 'ADM-2026-001', applicantName: 'Ishaan Verma', applyingFor: 'Grade 11 - Science', parentName: 'Sunil Verma', phone: '+91 98111 55661', email: 'sunil.v@gmail.com', appliedDate: '2026-10-18', previousSchool: 'St. Xavier High School', entranceScore: '92/100', status: 'INTERVIEW_SCHEDULED' },
    { id: 'ADM-2026-002', applicantName: 'Mira Kapoor', applyingFor: 'Grade 9', parentName: 'Deepak Kapoor', phone: '+91 98111 55662', email: 'deepak.k@gmail.com', appliedDate: '2026-10-20', previousSchool: 'Delhi Public School', entranceScore: '96/100', status: 'OFFER_ACCEPTED' },
    { id: 'ADM-2026-003', applicantName: 'Tanvi Sen', applyingFor: 'Grade 10', parentName: 'Subhash Sen', phone: '+91 98111 55663', email: 'subhash.s@gmail.com', appliedDate: '2026-10-24', previousSchool: 'Modern School', entranceScore: '84/100', status: 'UNDER_REVIEW' },
    { id: 'ADM-2026-004', applicantName: 'Kabir Batra', applyingFor: 'Grade 11 - Commerce', parentName: 'Vikram Batra', phone: '+91 98111 55664', email: 'vikram.b@gmail.com', appliedDate: '2026-10-26', previousSchool: 'Heritage Academy', entranceScore: '78/100', status: 'UNDER_REVIEW' },
  ]);

  const handleUpdateStatus = (id: string, newStatus: string) => {
    setApplications(prev =>
      prev.map(app => (app.id === id ? { ...app, status: newStatus } : app))
    );
  };

  const filtered = applications.filter(a =>
    (a.applicantName.toLowerCase().includes(searchTerm.toLowerCase()) ||
     a.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
     a.parentName.toLowerCase().includes(searchTerm.toLowerCase())) &&
    (statusFilter === 'ALL' || a.status === statusFilter)
  );

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Admissions & Intake Portal</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Student applicant registry, entrance test evaluations, interviews, and enrollment offers
          </p>
        </div>

        <div className="flex items-center gap-3">
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => navigate('/admissions/apply')}
          >
            New Application Intake Form
          </PillButton>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Total Applications</span>
          <p className="text-2xl font-black text-slate-900 mt-1">128 Received</p>
          <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 block">2026-27 Intake</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Offers Accepted</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">42 Students</p>
          <span className="text-[11px] font-semibold text-slate-400 mt-0.5 block">Enrollment confirmed</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Interviews Scheduled</span>
          <p className="text-2xl font-black text-blue-600 mt-1">18 Applicants</p>
          <span className="text-[11px] font-semibold text-blue-600 mt-0.5 block">This week</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Under Review</span>
          <p className="text-2xl font-black text-amber-600 mt-1">24 Applicants</p>
          <span className="text-[11px] font-semibold text-amber-600 mt-0.5 block">Verification in progress</span>
        </ElevatedCard>
      </div>

      {/* Filters & Table */}
      <ElevatedCard hoverable={false} className="overflow-hidden p-0">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search applicant name, ID, or parent..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 text-xs font-bold rounded-full border border-slate-200 bg-white text-slate-700"
          >
            <option value="ALL">All Application Statuses</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="INTERVIEW_SCHEDULED">Interview Scheduled</option>
            <option value="OFFER_ACCEPTED">Offer Accepted</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-6 py-3.5">App ID</th>
                <th className="px-6 py-3.5">Applicant Name</th>
                <th className="px-6 py-3.5">Applying For</th>
                <th className="px-6 py-3.5">Parent Contact</th>
                <th className="px-6 py-3.5 text-center">Entrance Test</th>
                <th className="px-6 py-3.5 text-center">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/80 transition-colors font-medium">
                  <td className="px-6 py-4 font-bold text-slate-700">{app.id}</td>
                  <td className="px-6 py-4">
                    <p className="font-black text-slate-900">{app.applicantName}</p>
                    <p className="text-[11px] text-slate-400">Prev: {app.previousSchool}</p>
                  </td>
                  <td className="px-6 py-4 font-bold text-emerald-700">{app.applyingFor}</td>
                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-800">{app.parentName}</p>
                    <p className="text-[11px] text-slate-400">{app.phone}</p>
                  </td>
                  <td className="px-6 py-4 text-center font-black text-slate-800">{app.entranceScore}</td>
                  <td className="px-6 py-4 text-center">
                    <Badge variant={
                      app.status === 'OFFER_ACCEPTED' ? 'green' :
                      app.status === 'INTERVIEW_SCHEDULED' ? 'blue' : 'amber'
                    }>
                      {app.status === 'OFFER_ACCEPTED' ? 'Offer Accepted' :
                       app.status === 'INTERVIEW_SCHEDULED' ? 'Interview Set' : 'Under Review'}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-right">
                    {app.status !== 'OFFER_ACCEPTED' ? (
                      <PillButton
                        variant="green"
                        size="sm"
                        onClick={() => handleUpdateStatus(app.id, 'OFFER_ACCEPTED')}
                      >
                        Accept & Enroll
                      </PillButton>
                    ) : (
                      <span className="text-xs font-bold text-emerald-600">Enrolled</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ElevatedCard>
    </div>
  );
};

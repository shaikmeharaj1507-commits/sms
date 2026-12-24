import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import {
  Building2,
  FileDown,
  FileSpreadsheet,
  Lock,
  Search,
  Users,
  GraduationCap,
  BookOpen,
  UserPlus,
} from 'lucide-react';
import API from '../../services/api';
import { exportRowsToCsv, exportSuperAdminExcel, exportSuperAdminStatementPdf } from '../../utils/exportUtils';

const resolveScopeLabel = (selectedInst: string, list: Array<{ _id: string; name: string; code: string }>) => {
  if (selectedInst === 'ALL') return `All Registered Schools (${list.length})`;
  const found = list.find((i) => i._id === selectedInst);
  return found ? `${found.name} (${found.code})` : 'Selected School';
};

interface InstOption {
  _id: string;
  name: string;
  code: string;
  type?: string;
  isActive?: boolean;
}

const ExportToolbar: React.FC<{
  institutionsList: InstOption[];
  selectedInst: string;
  onSelectInst: (val: string) => void;
  search?: string;
  onSearch?: (val: string) => void;
  onExportPdf: () => void;
  onExportCsv: () => void;
  onExportExcel: () => void;
}> = ({
  institutionsList,
  selectedInst,
  onSelectInst,
  search,
  onSearch,
  onExportPdf,
  onExportCsv,
  onExportExcel,
}) => (
  <div className="flex flex-wrap items-center gap-2">
    {onSearch && (
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Search name, ID, email..."
          value={search || ''}
          onChange={(e) => onSearch(e.target.value)}
          className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium"
        />
      </div>
    )}

    <select
      value={selectedInst}
      onChange={(e) => onSelectInst(e.target.value)}
      className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
    >
      <option value="ALL">All Schools ({institutionsList.length})</option>
      {institutionsList.map((inst) => (
        <option key={inst._id} value={inst._id}>
          {inst.name} ({inst.code})
        </option>
      ))}
    </select>

    <button
      type="button"
      onClick={onExportPdf}
      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
    >
      <FileDown className="w-3.5 h-3.5" /> PDF
    </button>
    <button
      type="button"
      onClick={onExportCsv}
      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#078653] text-xs font-bold cursor-pointer"
    >
      <FileDown className="w-3.5 h-3.5" /> CSV
    </button>
    <button
      type="button"
      onClick={onExportExcel}
      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer"
    >
      <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
    </button>
  </div>
);

export const SuperAdminStudentsPage: React.FC = () => {
  const [groups, setGroups] = useState<any[]>([]);
  const [institutionsList, setInstitutionsList] = useState<InstOption[]>([]);
  const [selectedInst, setSelectedInst] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    API.get('/super-admin/students', {
      params: {
        institutionId: selectedInst !== 'ALL' ? selectedInst : undefined,
        search: search.trim() || undefined,
      },
    })
      .then((res) => {
        setGroups(res.data?.groups || []);
        setInstitutionsList(res.data?.institutionsList || []);
      })
      .finally(() => setLoading(false));
  }, [selectedInst, search]);

  const headers = ['School', 'Code', 'Student ID', 'Name', 'Class', 'Section', 'Roll No', 'Email', 'Type', 'Status'];
  const rows = groups.flatMap((g) =>
    (g.students || []).map((s: any) => [
      g.institution.name,
      g.institution.code,
      s.studentId,
      s.name,
      s.gradeClass || '-',
      s.section || '-',
      s.rollNo || '-',
      s.email,
      s.studentType || 'Day Scholar',
      s.status,
    ])
  );

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Users className="w-6 h-6 text-emerald-600" />
            <h1 className="text-2xl font-black text-slate-900">School-Wise Students Directory</h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold">
              <Lock className="w-3 h-3 text-emerald-400" /> Read-Only
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Divided cleanly by institution — view &amp; export student rosters without altering school operations
          </p>
        </div>

        <ExportToolbar
          institutionsList={institutionsList}
          selectedInst={selectedInst}
          onSelectInst={setSelectedInst}
          search={search}
          onSearch={setSearch}
          onExportPdf={() => {
            const scope = resolveScopeLabel(selectedInst, institutionsList);
            void exportSuperAdminStatementPdf({
              filename: 'school_wise_students',
              statementType: 'DIRECTORY AUDIT STATEMENT',
              title: 'School-Wise Students Directory',
              subtitle: 'Super Admin Read-Only Multi-Tenant Student Roster Statement',
              scopeName: scope,
              headers,
              rows,
              metrics: [
                { label: 'Total Students', value: String(rows.length), accent: 'emerald' },
                { label: 'Institutions Shown', value: String(groups.length), accent: 'blue' },
                { label: 'Filter Applied', value: search.trim() ? `"${search.trim()}"` : 'None', accent: 'slate' },
              ],
            });
          }}
          onExportCsv={() => exportRowsToCsv('school_wise_students', headers, rows)}
          onExportExcel={() =>
            exportSuperAdminExcel(
              'school_wise_students',
              'Students',
              'School-Wise Students Directory',
              resolveScopeLabel(selectedInst, institutionsList),
              headers,
              rows
            )
          }
        />
      </div>

      {loading ? (
        <ElevatedCard><p className="text-xs font-bold text-slate-500 py-8 text-center">Loading school-wise students...</p></ElevatedCard>
      ) : (
        groups.map((g) => (
          <ElevatedCard
            key={g.institution._id}
            title={`${g.institution.name} (${g.institution.code})`}
            subtitle={`${g.count} enrolled student(s)`}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold">
                    <th className="py-2">Student ID</th>
                    <th className="py-2">Name</th>
                    <th className="py-2">Class &amp; Section</th>
                    <th className="py-2">Email / Phone</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {g.students.length > 0 ? (
                    g.students.map((s: any) => (
                      <tr key={s._id}>
                        <td className="py-2.5 font-mono font-bold text-slate-800">{s.studentId}</td>
                        <td className="py-2.5 font-bold text-slate-900">{s.name}</td>
                        <td className="py-2.5">{s.gradeClass || '-'} {s.section ? `(${s.section})` : ''}</td>
                        <td className="py-2.5 text-slate-500">{s.email}</td>
                        <td className="py-2.5 text-right"><Badge variant="green">{s.status || 'Active'}</Badge></td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan={5} className="py-4 text-center text-slate-400">No students in this school yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </ElevatedCard>
        ))
      )}
    </div>
  );
};

export const SuperAdminFacultyPage: React.FC = () => {
  const [groups, setGroups] = useState<any[]>([]);
  const [institutionsList, setInstitutionsList] = useState<InstOption[]>([]);
  const [selectedInst, setSelectedInst] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    API.get('/super-admin/faculty', {
      params: {
        institutionId: selectedInst !== 'ALL' ? selectedInst : undefined,
        search: search.trim() || undefined,
      },
    })
      .then((res) => {
        setGroups(res.data?.groups || []);
        setInstitutionsList(res.data?.institutionsList || []);
      })
      .finally(() => setLoading(false));
  }, [selectedInst, search]);

  const headers = ['School', 'Code', 'Teacher ID', 'Name', 'Department', 'Designation', 'Email', 'Phone', 'Status'];
  const rows = groups.flatMap((g) =>
    (g.faculty || []).map((t: any) => [
      g.institution.name,
      g.institution.code,
      t.teacherId,
      t.name,
      t.department || '-',
      t.designation || 'Faculty',
      t.email,
      t.phone || '-',
      t.status || 'Active',
    ])
  );

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <GraduationCap className="w-6 h-6 text-[#078653]" />
            <h1 className="text-2xl font-black text-slate-900">School-Wise Faculty Directory</h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold">
              <Lock className="w-3 h-3 text-emerald-400" /> Read-Only
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Divided by institution — faculty management &amp; class allocations are controlled strictly by each school&apos;s Admin
          </p>
        </div>

        <ExportToolbar
          institutionsList={institutionsList}
          selectedInst={selectedInst}
          onSelectInst={setSelectedInst}
          search={search}
          onSearch={setSearch}
          onExportPdf={() => {
            const scope = resolveScopeLabel(selectedInst, institutionsList);
            void exportSuperAdminStatementPdf({
              filename: 'school_wise_faculty',
              statementType: 'DIRECTORY AUDIT STATEMENT',
              title: 'School-Wise Faculty Directory',
              subtitle: 'Super Admin Read-Only Multi-Tenant Teaching Staff Statement',
              scopeName: scope,
              headers,
              rows,
              metrics: [
                { label: 'Total Faculty', value: String(rows.length), accent: 'blue' },
                { label: 'Institutions Shown', value: String(groups.length), accent: 'emerald' },
                { label: 'Filter Applied', value: search.trim() ? `"${search.trim()}"` : 'None', accent: 'slate' },
              ],
            });
          }}
          onExportCsv={() => exportRowsToCsv('school_wise_faculty', headers, rows)}
          onExportExcel={() =>
            exportSuperAdminExcel(
              'school_wise_faculty',
              'Faculty',
              'School-Wise Faculty Directory',
              resolveScopeLabel(selectedInst, institutionsList),
              headers,
              rows
            )
          }
        />
      </div>

      {loading ? (
        <ElevatedCard><p className="text-xs font-bold text-slate-500 py-8 text-center">Loading school-wise faculty...</p></ElevatedCard>
      ) : (
        groups.map((g) => (
          <ElevatedCard
            key={g.institution._id}
            title={`${g.institution.name} (${g.institution.code})`}
            subtitle={`${g.count} faculty member(s)`}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold">
                    <th className="py-2">Teacher ID</th>
                    <th className="py-2">Name</th>
                    <th className="py-2">Department</th>
                    <th className="py-2">Email</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {g.faculty.length > 0 ? (
                    g.faculty.map((t: any) => (
                      <tr key={t._id}>
                        <td className="py-2.5 font-mono font-bold text-slate-800">{t.teacherId}</td>
                        <td className="py-2.5 font-bold text-slate-900">{t.name}</td>
                        <td className="py-2.5">{t.department || 'General'} • {t.designation || 'Faculty'}</td>
                        <td className="py-2.5 text-slate-500">{t.email}</td>
                        <td className="py-2.5 text-right"><Badge variant="green">{t.status || 'Active'}</Badge></td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan={5} className="py-4 text-center text-slate-400">No faculty records in this school yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </ElevatedCard>
        ))
      )}
    </div>
  );
};

export const SuperAdminClassesPage: React.FC = () => {
  const [groups, setGroups] = useState<any[]>([]);
  const [institutionsList, setInstitutionsList] = useState<InstOption[]>([]);
  const [selectedInst, setSelectedInst] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    API.get('/super-admin/classes', {
      params: selectedInst !== 'ALL' ? { institutionId: selectedInst } : undefined,
    })
      .then((res) => {
        setGroups(res.data?.groups || []);
        setInstitutionsList(res.data?.institutionsList || []);
      })
      .finally(() => setLoading(false));
  }, [selectedInst]);

  const headers = ['School', 'Code', 'Class Name', 'Section', 'Strength', 'Status'];
  const rows = groups.flatMap((g) =>
    (g.classes || []).map((c: any) => [
      g.institution.name,
      g.institution.code,
      c.name,
      c.section || '-',
      c.maxStrength || '-',
      c.status || 'Active',
    ])
  );

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-emerald-600" />
            <h1 className="text-2xl font-black text-slate-900">School-Wise Classes &amp; Sections</h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold">
              <Lock className="w-3 h-3 text-emerald-400" /> Read-Only
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Each school defines its own grades &amp; sections (Primary–5th, 6th–10th, or 1st–10th); Super Admin view is strictly read-only
          </p>
        </div>

        <ExportToolbar
          institutionsList={institutionsList}
          selectedInst={selectedInst}
          onSelectInst={setSelectedInst}
          onExportPdf={() => {
            const scope = resolveScopeLabel(selectedInst, institutionsList);
            void exportSuperAdminStatementPdf({
              filename: 'school_wise_classes',
              statementType: 'ACADEMIC STRUCTURE STATEMENT',
              title: 'School-Wise Classes & Sections',
              subtitle: 'Super Admin Read-Only Academic Configuration Ledger',
              scopeName: scope,
              headers,
              rows,
              metrics: [
                { label: 'Class Sections', value: String(rows.length), accent: 'emerald' },
                { label: 'Institutions Shown', value: String(groups.length), accent: 'blue' },
              ],
              rightAlignCols: [4],
            });
          }}
          onExportCsv={() => exportRowsToCsv('school_wise_classes', headers, rows)}
          onExportExcel={() =>
            exportSuperAdminExcel(
              'school_wise_classes',
              'Classes',
              'School-Wise Classes & Sections',
              resolveScopeLabel(selectedInst, institutionsList),
              headers,
              rows
            )
          }
        />
      </div>

      {loading ? (
        <ElevatedCard><p className="text-xs font-bold text-slate-500 py-8 text-center">Loading school-wise classes...</p></ElevatedCard>
      ) : (
        groups.map((g) => (
          <ElevatedCard
            key={g.institution._id}
            title={`${g.institution.name} (${g.institution.code})`}
            subtitle={`${g.classCount} class sections • ${g.subjectCount} subjects configured by school admin`}
          >
            <div className="flex flex-wrap gap-2">
              {g.classes.length > 0 ? (
                g.classes.map((c: any) => (
                  <div key={c._id} className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <span className="font-black text-slate-900">{c.name}</span>
                    {c.section ? <span className="ml-1.5 font-mono text-emerald-700">Sec {c.section}</span> : null}
                    {c.maxStrength ? <span className="ml-2 text-slate-500">Cap: {c.maxStrength}</span> : null}
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400">No classes configured yet by this school.</p>
              )}
            </div>
          </ElevatedCard>
        ))
      )}
    </div>
  );
};

export const SuperAdminAdmissionsPage: React.FC = () => {
  const [groups, setGroups] = useState<any[]>([]);
  const [institutionsList, setInstitutionsList] = useState<InstOption[]>([]);
  const [selectedInst, setSelectedInst] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    API.get('/super-admin/admissions', {
      params: {
        institutionId: selectedInst !== 'ALL' ? selectedInst : undefined,
        search: search.trim() || undefined,
      },
    })
      .then((res) => {
        setGroups(res.data?.groups || []);
        setInstitutionsList(res.data?.institutionsList || []);
      })
      .finally(() => setLoading(false));
  }, [selectedInst, search]);

  const headers = ['School', 'Code', 'Application ID', 'Applicant Name', 'Class', 'Parent/Guardian', 'Email', 'Phone', 'Status'];
  const rows = groups.flatMap((g) =>
    (g.admissions || []).map((a: any) => [
      g.institution.name,
      g.institution.code,
      a.applicationId,
      a.applicantName,
      a.applyingForClass || '-',
      a.guardianName || '-',
      a.email || '-',
      a.phone || '-',
      a.status,
    ])
  );

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-6 h-6 text-emerald-600" />
            <h1 className="text-2xl font-black text-slate-900">School-Wise Admissions &amp; Admitted Students</h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold">
              <Lock className="w-3 h-3 text-emerald-400" /> Read-Only + Export
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            View &amp; download admitted student applications per school (student admissions are performed strictly by each school&apos;s Admin)
          </p>
        </div>

        <ExportToolbar
          institutionsList={institutionsList}
          selectedInst={selectedInst}
          onSelectInst={setSelectedInst}
          search={search}
          onSearch={setSearch}
          onExportPdf={() => {
            const scope = resolveScopeLabel(selectedInst, institutionsList);
            void exportSuperAdminStatementPdf({
              filename: 'school_wise_admissions',
              statementType: 'ADMISSIONS AUDIT STATEMENT',
              title: 'School-Wise Admitted Students & Applications',
              subtitle: 'Super Admin Read-Only Multi-Tenant Admissions Ledger',
              scopeName: scope,
              headers,
              rows,
              metrics: [
                { label: 'Total Records', value: String(rows.length), accent: 'emerald' },
                { label: 'Institutions Shown', value: String(groups.length), accent: 'blue' },
                { label: 'Filter Applied', value: search.trim() ? `"${search.trim()}"` : 'None', accent: 'slate' },
              ],
            });
          }}
          onExportCsv={() => exportRowsToCsv('school_wise_admissions', headers, rows)}
          onExportExcel={() =>
            exportSuperAdminExcel(
              'school_wise_admissions',
              'Admissions',
              'School-Wise Admissions & Admitted Students',
              resolveScopeLabel(selectedInst, institutionsList),
              headers,
              rows
            )
          }
        />
      </div>

      {loading ? (
        <ElevatedCard><p className="text-xs font-bold text-slate-500 py-8 text-center">Loading school-wise admissions...</p></ElevatedCard>
      ) : (
        groups.map((g) => (
          <ElevatedCard
            key={g.institution._id}
            title={`${g.institution.name} (${g.institution.code})`}
            subtitle={`${g.admittedCount} admitted • ${g.totalApplications} total applications`}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold">
                    <th className="py-2">App ID</th>
                    <th className="py-2">Applicant Name</th>
                    <th className="py-2">Applied Class</th>
                    <th className="py-2">Guardian &amp; Contact</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {g.admissions.length > 0 ? (
                    g.admissions.map((a: any) => (
                      <tr key={a._id}>
                        <td className="py-2.5 font-mono font-bold text-slate-800">{a.applicationId}</td>
                        <td className="py-2.5 font-bold text-slate-900">{a.applicantName}</td>
                        <td className="py-2.5">{a.applyingForClass || '-'}</td>
                        <td className="py-2.5 text-slate-500">
                          {a.guardianName || '-'} {a.phone ? `• ${a.phone}` : ''}
                        </td>
                        <td className="py-2.5 text-right">
                          <Badge variant={['OFFER_ACCEPTED', 'APPROVED', 'ENROLLED'].includes(String(a.status || '').toUpperCase()) ? 'green' : 'amber'}>
                            {a.status}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan={5} className="py-4 text-center text-slate-400">No admissions recorded in this school yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </ElevatedCard>
        ))
      )}
    </div>
  );
};

export const SuperAdminInstitutionInspectBanner: React.FC = () => (
  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
    <Building2 className="w-3.5 h-3.5 text-emerald-600" /> Multi-Tenant Read-Only View
  </div>
);

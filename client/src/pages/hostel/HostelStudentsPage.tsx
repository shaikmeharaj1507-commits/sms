import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Users,
  Search,
  Plus,
  Phone,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  FileDown,
  Home,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';
import { lookupStudentByRoll } from '../../utils/studentLookup';
import { exportInstitutionTablePdf } from '../../utils/exportUtils';

export const HostelStudentsPage: React.FC = () => {
  const navigate = useNavigate();
  const [residents, setResidents] = useState<any[]>([]);
  const [registeredStudents, setRegisteredStudents] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [lastAllocatedResident, setLastAllocatedResident] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [studentSearch, setStudentSearch] = useState('');
  const [residentBlockFilter, setResidentBlockFilter] = useState('ALL');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals
  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [showReallocateModal, setShowReallocateModal] = useState(false);
  const [selectedResident, setSelectedResident] = useState<any>(null);
  const [submittingAllocate, setSubmittingAllocate] = useState(false);
  const [confirmStudentDetails, setConfirmStudentDetails] = useState(false);

  const [allocateForm, setAllocateForm] = useState({
    studentId: '',
    studentName: '',
    studentRoll: '',
    studentEmail: '',
    studentPhone: '',
    gradeClass: '',
    section: '',
    blockName: '',
    roomNo: '',
    bedNo: '',
    checkInDate: new Date().toISOString().split('T')[0],
    guardianName: '',
    guardianPhone: '',
    guardianRelation: 'Parent',
  });

  const [reallocateForm, setReallocateForm] = useState({
    blockName: '',
    roomNo: '',
    bedNo: '',
  });
  const [inlineRow, setInlineRow] = useState({
    studentRoll: '',
    studentName: '',
    gradeClass: '',
    blockName: '',
    roomId: '',
    guardianName: '',
    guardianPhone: '',
  });
  const [savingInlineRow, setSavingInlineRow] = useState(false);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchResidents = async () => {
    setLoading(true);
    try {
      const [resRes, stuRes, roomRes, clsRes] = await Promise.allSettled([
        API.get('/hostel/residents'),
        API.get('/hostel/residents/available'),
        API.get('/hostel/rooms'),
        API.get('/academics/classes'),
      ]);
      if (resRes.status === 'fulfilled') {
        setResidents(resRes.value.data?.data || resRes.value.data?.residents || []);
      }
      if (stuRes.status === 'fulfilled') {
        setRegisteredStudents(stuRes.value.data?.students || stuRes.value.data?.data || []);
      }
      if (roomRes.status === 'fulfilled') {
        setRooms(roomRes.value.data?.data || roomRes.value.data?.rooms || []);
      }
      if (clsRes.status === 'fulfilled') {
        const list = clsRes.value.data?.classes || clsRes.value.data?.data || [];
        setClasses(
          Array.from(
            new Set(list.map((c: any) => String(c.name || c.gradeClass || '').trim()).filter(Boolean))
          )
        );
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch residents', 'error');
    } finally {
      setLoading(false);
    }
  };

  const blockOptions = Array.from(
    new Set([...rooms.map((r) => r.blockName), ...residents.map((r) => r.blockName)].filter(Boolean))
  );
  const classOptions = Array.from(
    new Set([...classes, ...registeredStudents.map((s) => s.gradeClass)].filter(Boolean))
  );
  const selectedAllocateRoom = rooms.find((room) => room.blockName === allocateForm.blockName && room.roomNo === allocateForm.roomNo);
  const availableBeds = selectedAllocateRoom
    ? (() => {
        const cap = Number(selectedAllocateRoom.capacity || 0);
        const occupiedCount = (selectedAllocateRoom.occupants || []).length;
        const limit = cap > 0 ? cap : occupiedCount + 3;
        return Array.from({ length: limit }, (_, index) => `Bed ${index + 1}`).filter(
          (bed) => !(selectedAllocateRoom.occupants || []).some((occupant: any) => String(occupant.bedNo || '').toLowerCase() === bed.toLowerCase())
        );
      })()
    : [];

  useEffect(() => {
    fetchResidents();
  }, []);

  const handleSelectRegisteredStudent = (studentId: string) => {
    const stu = registeredStudents.find((s) => s._id === studentId);
    if (!stu) return;
    setAllocateForm((prev) => ({
      ...prev,
      studentId: stu._id,
      studentName: stu.name || prev.studentName,
      studentRoll: stu.rollNo || prev.studentRoll,
      studentEmail: stu.email || prev.studentEmail,
      studentPhone: stu.phone || prev.studentPhone,
      gradeClass: stu.gradeClass || prev.gradeClass,
      section: stu.section || prev.section,
      guardianName: stu.parentName && stu.parentName !== 'Not specified' ? stu.parentName : prev.guardianName,
      guardianPhone: stu.phone || prev.guardianPhone,
    }));
  };

  const handleAllocateRollChange = async (val: string) => {
    setAllocateForm((prev) => ({ ...prev, studentRoll: val }));
    const matched = await lookupStudentByRoll(val, registeredStudents);
    if (matched) {
      setAllocateForm((prev) => ({
        ...prev,
        studentId: matched._id,
        studentRoll: val,
        studentName: matched.name || prev.studentName,
        studentEmail: matched.email || prev.studentEmail,
        studentPhone: matched.phone || prev.studentPhone,
        gradeClass: matched.gradeClass || prev.gradeClass,
        section: matched.section || prev.section,
        guardianName: matched.parentName && matched.parentName !== 'Not specified' ? matched.parentName : prev.guardianName,
        guardianPhone: matched.phone || prev.guardianPhone,
      }));
    }
  };

  const handleAllocateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocateForm.studentId || !allocateForm.blockName || !allocateForm.roomNo || !allocateForm.bedNo || !confirmStudentDetails) {
      showToast('Select a student, confirm the institution details, and choose an available room and bed.', 'error');
      return;
    }
    setSubmittingAllocate(true);
    try {
      const res = await API.post('/hostel/residents', { studentId: allocateForm.studentId, blockName: allocateForm.blockName, roomNo: allocateForm.roomNo, bedNo: allocateForm.bedNo });
      const created = res.data?.allocation || res.data?.data;
      if (created) {
        setLastAllocatedResident(created);
        setResidents((prev) => [created, ...prev.filter((r) => r._id !== created._id)]);
      }
      setResidentBlockFilter('ALL');
      setStudentSearch('');
      showToast(res.data?.message || 'Resident allocated successfully!');
      setShowAllocateModal(false);
      setAllocateForm({
        studentId: '',
        studentName: '',
        studentRoll: '',
        studentEmail: '',
        studentPhone: '',
        gradeClass: '',
        section: '',
        blockName: '',
        roomNo: '',
        bedNo: '',
        checkInDate: new Date().toISOString().split('T')[0],
        guardianName: '',
        guardianPhone: '',
        guardianRelation: 'Parent',
      });
      setConfirmStudentDetails(false);
      await fetchResidents();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to allocate bed.', 'error');
    } finally {
      setSubmittingAllocate(false);
    }
  };

  const handleOpenReallocateModal = (resItem: any) => {
    setSelectedResident(resItem);
    setReallocateForm({
      blockName: resItem.blockName,
      roomNo: resItem.roomNo,
      bedNo: resItem.bedNo || 'Bed 1',
    });
    setShowReallocateModal(true);
  };

  const handleReallocateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResident) return;
    try {
      const res = await API.put(`/hostel/residents/${selectedResident._id}/reallocate`, reallocateForm);
      showToast(res.data?.message || 'Resident transferred successfully!');
      setShowReallocateModal(false);
      fetchResidents();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to reallocate resident.', 'error');
    }
  };

  const handleVacateResident = async (resItem: any) => {
    if (!window.confirm(`Mark ${resItem.studentName} as checked out from ${resItem.blockName} (${resItem.roomNo})?`)) return;
    try {
      const res = await API.put(`/hostel/residents/${resItem._id}/vacate`);
      showToast(res.data?.message || 'Resident checked out. Bed freed.');
      fetchResidents();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to vacate resident.', 'error');
    }
  };

  const handleInlineRollLookup = async (val: string) => {
    setInlineRow((prev) => ({ ...prev, studentRoll: val }));
    const matched = await lookupStudentByRoll(val, registeredStudents);
    if (matched) {
      setInlineRow((prev) => ({
        ...prev,
        studentRoll: val,
        studentName: matched.name || prev.studentName,
        gradeClass: matched.gradeClass || prev.gradeClass,
        guardianName: (matched.parentName && matched.parentName !== 'Not specified' ? matched.parentName : '') || prev.guardianName,
        guardianPhone: (matched as any).parentPhone || matched.phone || prev.guardianPhone,
      }));
    }
  };

  const handleSaveInlineRow = async () => {
    if (!inlineRow.roomId || !inlineRow.studentName.trim() || !inlineRow.studentRoll.trim()) {
      showToast('Select Block & Room, and enter Roll No and Student Name.', 'error');
      return;
    }
    setSavingInlineRow(true);
    try {
      const res = await API.post(`/hostel/rooms/${inlineRow.roomId}/students`, {
        studentRoll: inlineRow.studentRoll.trim(),
        studentName: inlineRow.studentName.trim(),
        gradeClass: inlineRow.gradeClass.trim(),
        guardianName: inlineRow.guardianName.trim(),
        guardianPhone: inlineRow.guardianPhone.trim(),
      });
      showToast(res.data?.message || 'Student added to room!');
      setInlineRow((prev) => ({
        ...prev,
        studentRoll: '',
        studentName: '',
        gradeClass: '',
        guardianName: '',
        guardianPhone: '',
      }));
      await fetchResidents();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to add student row.', 'error');
    } finally {
      setSavingInlineRow(false);
    }
  };

  const handleExportStudentsPdf = () => {
    exportInstitutionTablePdf({
      filename: 'Hostel_Resident_Students',
      title: 'HOSTEL RESIDENT STUDENTS DIRECTORY',
      subtitle: `Block Filter: ${residentBlockFilter} | Total Students: ${filteredResidents.length}`,
      orientation: 'landscape',
      columns: [
        { header: 'Roll No', width: 28, align: 'left', bold: true },
        { header: 'Name', width: 52, align: 'left', bold: true },
        { header: 'Class', width: 28, align: 'left' },
        { header: 'Block', width: 32, align: 'left' },
        { header: 'Room', width: 28, align: 'left', bold: true },
        { header: 'Parent Name', width: 48, align: 'left' },
        { header: 'Parent Phone Number', width: 53, align: 'left' },
      ],
      rows: filteredResidents.map((r) => [
        r.studentRoll || '—',
        r.studentName || '—',
        r.gradeClass || '—',
        r.blockName || '—',
        r.roomNo || '—',
        r.guardianName || '—',
        r.guardianPhone || '—',
      ]),
      emptyMessage: 'No hostel resident students recorded yet.',
    });
    showToast('Hostel student details PDF downloaded!');
  };

  const filteredResidents = residents.filter((r) => {
    const matchBlock = residentBlockFilter === 'ALL' || r.blockName === residentBlockFilter;
    const matchSearch =
      (r.studentName || '').toLowerCase().includes(studentSearch.toLowerCase()) ||
      (r.studentRoll || '').toLowerCase().includes(studentSearch.toLowerCase()) ||
      (r.roomNo || '').toLowerCase().includes(studentSearch.toLowerCase());
    return matchBlock && matchSearch;
  });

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
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Hostel Resident Students</h1>
            <p className="text-xs text-slate-500 font-medium">Complete institutional roster of enrolled students residing in campus hostel blocks</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton
            variant="outline"
            size="sm"
            icon={<Home className="w-4 h-4 text-[#078653]" />}
            onClick={() => navigate('/hostel/rooms')}
          >
            Blocks &amp; Room Tables
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4" />}
            onClick={handleExportStudentsPdf}
          >
            Export PDF
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchResidents}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowAllocateModal(true)}
          >
            Allocate Resident
          </PillButton>
        </div>
      </div>

      {/* Recently Allocated Student Details Confirmation Card */}
      {lastAllocatedResident && (
        <ElevatedCard hoverable={false} className="bg-emerald-50/70 border border-emerald-200 p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase">
                  <CheckCircle2 className="w-3 h-3" /> Allocated Resident Details
                </span>
                <span className="text-xs font-mono font-bold text-emerald-900">
                  Roll #{lastAllocatedResident.studentRoll}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-1">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Student</span>
                  <span className="font-black text-slate-900">{lastAllocatedResident.studentName}</span>
                  <span className="text-[11px] text-slate-600 block">
                    {lastAllocatedResident.gradeClass} ({lastAllocatedResident.section})
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Hostel & Room</span>
                  <span className="font-bold text-slate-900">{lastAllocatedResident.blockName}</span>
                  <span className="text-[11px] text-emerald-700 font-semibold block">
                    {lastAllocatedResident.roomNo} • {lastAllocatedResident.bedNo}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Contact</span>
                  <span className="font-semibold text-slate-800 block">{lastAllocatedResident.studentPhone}</span>
                  {lastAllocatedResident.studentEmail && (
                    <span className="text-[11px] text-slate-500 block truncate">{lastAllocatedResident.studentEmail}</span>
                  )}
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Guardian & Check-In</span>
                  <span className="font-semibold text-slate-800 block">{lastAllocatedResident.guardianName} ({lastAllocatedResident.guardianPhone})</span>
                  <span className="text-[11px] text-slate-500 block">Checked in: {lastAllocatedResident.checkInDate}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastAllocatedResident(null)}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-full"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </ElevatedCard>
      )}

      {/* Directory Card */}
      <ElevatedCard
        hoverable={false}
        title="Residents Directory"
        subtitle={`Showing ${filteredResidents.length} enrolled resident students`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={residentBlockFilter}
              onChange={(e) => setResidentBlockFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Blocks</option>
              {blockOptions.map((block) => (
                <option key={block} value={block}>{block}</option>
              ))}
            </select>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by student, roll #, or room..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading residents...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Roll No</th>
                  <th className="py-3 px-3">Resident Student</th>
                  <th className="py-3 px-3">Hostel Block</th>
                  <th className="py-3 px-3">Room & Bed</th>
                  <th className="py-3 px-3">Check-In Date</th>
                  <th className="py-3 px-3">Guardian Contact</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredResidents.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-slate-700">{item.studentRoll}</td>
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{item.studentName}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.gradeClass} {item.section ? `(${item.section})` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-slate-700 font-medium">{item.blockName}</td>
                    <td className="py-3 px-3">
                      <span className="font-bold text-slate-900">{item.roomNo}</span>
                      <span className="text-[11px] text-slate-500 block">{item.bedNo || 'Bed 1'}</span>
                    </td>
                    <td className="py-3 px-3 text-slate-600">{item.checkInDate}</td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-800">{item.guardianName}</p>
                      <a
                        href={`tel:${item.guardianPhone}`}
                        className="text-[11px] text-emerald-600 hover:underline flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3" /> {item.guardianPhone}
                      </a>
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant={item.status === 'ACTIVE_RESIDENT' ? 'green' : 'neutral'}>
                        {item.status === 'ACTIVE_RESIDENT' ? 'Active Resident' : 'Vacated'}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {item.status === 'ACTIVE_RESIDENT' ? (
                          <>
                            <PillButton
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenReallocateModal(item)}
                            >
                              Reallocate
                            </PillButton>
                            <button
                              type="button"
                              onClick={() => handleVacateResident(item)}
                              className="text-xs font-bold text-rose-600 hover:text-rose-800 px-2 py-1 rounded-lg hover:bg-rose-50"
                            >
                              Vacate
                            </button>
                          </>
                        ) : (
                          <span className="text-[11px] text-slate-400">Checked Out</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}

                {/* Inline Tabular Row for Quick Room Allocation */}
                <tr className="bg-[#ECFDF5]/50 border-t-2 border-[#A7F3D0]">
                  <td className="py-2.5 px-2.5">
                    <input
                      type="text"
                      placeholder="Roll No *"
                      value={inlineRow.studentRoll}
                      onChange={(e) => void handleInlineRollLookup(e.target.value)}
                      className="w-24 px-2 py-1.5 rounded-lg border border-[#A7F3D0] bg-white font-mono font-bold text-slate-900 focus:outline-none focus:border-[#078653]"
                    />
                  </td>
                  <td className="py-2.5 px-2.5">
                    <div className="flex flex-col gap-1">
                      <input
                        type="text"
                        placeholder="Student Name *"
                        value={inlineRow.studentName}
                        onChange={(e) => setInlineRow({ ...inlineRow, studentName: e.target.value })}
                        className="w-full min-w-[130px] px-2 py-1 rounded-lg border border-[#A7F3D0] bg-white font-bold text-slate-900 focus:outline-none focus:border-[#078653]"
                      />
                      <input
                        type="text"
                        placeholder="Class (e.g. Grade 8)"
                        value={inlineRow.gradeClass}
                        onChange={(e) => setInlineRow({ ...inlineRow, gradeClass: e.target.value })}
                        className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] text-slate-700 focus:outline-none focus:border-[#078653]"
                      />
                    </div>
                  </td>
                  <td className="py-2.5 px-2.5">
                    <select
                      value={inlineRow.blockName}
                      onChange={(e) => setInlineRow({ ...inlineRow, blockName: e.target.value, roomId: '' })}
                      className="w-28 px-2 py-1.5 rounded-lg border border-[#A7F3D0] bg-white font-semibold text-slate-800 focus:outline-none focus:border-[#078653]"
                    >
                      <option value="">Block *</option>
                      {blockOptions.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-2.5">
                    <select
                      value={inlineRow.roomId}
                      onChange={(e) => setInlineRow({ ...inlineRow, roomId: e.target.value })}
                      className="w-28 px-2 py-1.5 rounded-lg border border-[#A7F3D0] bg-white font-semibold text-slate-800 focus:outline-none focus:border-[#078653]"
                    >
                      <option value="">Room *</option>
                      {rooms
                        .filter((rm) => !inlineRow.blockName || rm.blockName === inlineRow.blockName)
                        .map((rm) => (
                          <option key={rm._id} value={rm._id}>
                            {rm.roomNo}
                          </option>
                        ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-2.5 text-[11px] text-slate-400">Today</td>
                  <td className="py-2.5 px-2.5">
                    <div className="flex flex-col gap-1">
                      <input
                        type="text"
                        placeholder="Parent Name"
                        value={inlineRow.guardianName}
                        onChange={(e) => setInlineRow({ ...inlineRow, guardianName: e.target.value })}
                        className="w-full min-w-[120px] px-2 py-1 rounded-lg border border-[#A7F3D0] bg-white text-slate-900 focus:outline-none focus:border-[#078653]"
                      />
                      <input
                        type="tel"
                        placeholder="Parent Phone"
                        value={inlineRow.guardianPhone}
                        onChange={(e) => setInlineRow({ ...inlineRow, guardianPhone: e.target.value })}
                        className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono text-[11px] text-slate-800 focus:outline-none focus:border-[#078653]"
                      />
                    </div>
                  </td>
                  <td className="py-2.5 px-2.5">
                    <Badge variant="green" size="sm">New Row</Badge>
                  </td>
                  <td className="py-2.5 px-2.5 text-right">
                    <PillButton
                      type="button"
                      variant="green"
                      size="sm"
                      disabled={savingInlineRow}
                      icon={<Plus className="w-3.5 h-3.5" />}
                      onClick={() => void handleSaveInlineRow()}
                    >
                      {savingInlineRow ? 'Adding...' : 'Add Row'}
                    </PillButton>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* Allocate Modal */}
      {showAllocateModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Allocate Hostel Bed</h3>
                  <p className="text-xs text-slate-500">Register a new resident student into a hostel block</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAllocateModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAllocateSubmit} className="space-y-3 text-xs">
              {registeredStudents.length > 0 && (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <label className="block font-bold text-slate-700 mb-1">
                    Institution Hostel Student Record *
                  </label>
                  <select
                    required
                    value={allocateForm.studentId}
                    onChange={(e) => { handleSelectRegisteredStudent(e.target.value); setConfirmStudentDetails(false); }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium focus:outline-none focus:border-emerald-500"
                  >
                    <option value="">Select a hostel student from Institution Admin records</option>
                    {registeredStudents.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.rollNo} — {s.name} ({s.gradeClass}{s.section ? `-${s.section}` : ''})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {allocateForm.studentId && <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-xs text-emerald-950">
                <p className="font-bold">Confirm institution record</p>
                <p className="mt-1">{allocateForm.studentName} · {allocateForm.studentRoll} · {allocateForm.gradeClass}{allocateForm.section ? ` / ${allocateForm.section}` : ''}</p>
                <label className="mt-3 flex items-center gap-2 font-semibold"><input type="checkbox" checked={confirmStudentDetails} onChange={(e) => setConfirmStudentDetails(e.target.checked)} /> I confirm these student details are correct</label>
              </div>}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Roll Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter roll number (auto-fills details)"
                    value={allocateForm.studentRoll}
                    onChange={(e) => void handleAllocateRollChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter student name"
                    value={allocateForm.studentName}
                    readOnly
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class / Grade</label>
                  <input
                    type="text"
                    list="hostel-student-classes"
                    placeholder="e.g. Grade 10"
                    value={allocateForm.gradeClass}
                    readOnly
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                  />
                  <datalist id="hostel-student-classes">
                    {classOptions.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Section</label>
                  <input
                    type="text"
                    placeholder="e.g. A"
                    value={allocateForm.section}
                    readOnly
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Email</label>
                  <input
                    type="email"
                    placeholder="student@school.edu"
                    value={allocateForm.studentEmail}
                    readOnly
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Mobile Phone</label>
                  <input
                    type="text"
                    value={allocateForm.studentPhone}
                    readOnly
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Hostel Block *</label>
                  <select required
                    value={allocateForm.blockName}
                    onChange={(e) => setAllocateForm({ ...allocateForm, blockName: e.target.value, roomNo: '', bedNo: '' })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white font-medium"
                  ><option value="">Select assigned block</option>{blockOptions.map((block) => <option key={block} value={block}>{block}</option>)}</select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room Number *</label>
                  <select required
                    value={allocateForm.roomNo}
                    onChange={(e) => setAllocateForm({ ...allocateForm, roomNo: e.target.value, bedNo: '' })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  ><option value="">Select available room</option>{rooms.filter((room) => room.blockName === allocateForm.blockName && Number(room.occupied || 0) < Number(room.capacity || 0)).map((room) => <option key={room._id} value={room.roomNo}>{room.roomNo} · {room.capacity - (room.occupied || 0)} beds free</option>)}</select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bed Number</label>
                  <select
                    value={allocateForm.bedNo}
                    onChange={(e) => setAllocateForm({ ...allocateForm, bedNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    <option value="">Select available bed</option>
                    {availableBeds.map((bed) => <option key={bed} value={bed}>{bed}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Check-in Date</label>
                  <input
                    type="date"
                    value={allocateForm.checkInDate}
                    onChange={(e) => setAllocateForm({ ...allocateForm, checkInDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <span className="font-bold text-slate-700 block">Emergency Guardian Contact</span>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Guardian Name"
                    value={allocateForm.guardianName}
                    onChange={(e) => setAllocateForm({ ...allocateForm, guardianName: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Guardian Phone"
                    value={allocateForm.guardianPhone}
                    onChange={(e) => setAllocateForm({ ...allocateForm, guardianPhone: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Relation (Parent)"
                    value={allocateForm.guardianRelation}
                    onChange={(e) => setAllocateForm({ ...allocateForm, guardianRelation: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAllocateModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingAllocate}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submittingAllocate ? 'Allocating...' : 'Confirm Allocation'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reallocate Modal */}
      {showReallocateModal && selectedResident && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">Reallocate Resident Bed</h3>
                <p className="text-xs text-slate-500">
                  Transfer {selectedResident.studentName} ({selectedResident.studentRoll})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReallocateModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReallocateSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Hostel Block</label>
                <input
                  type="text"
                  required
                  list="hostel-student-blocks"
                  placeholder="Enter or select block"
                  value={reallocateForm.blockName}
                  onChange={(e) => setReallocateForm({ ...reallocateForm, blockName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Room Number</label>
                  <input
                    type="text"
                    required
                    value={reallocateForm.roomNo}
                    onChange={(e) => setReallocateForm({ ...reallocateForm, roomNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bed Number</label>
                  <select
                    value={reallocateForm.bedNo}
                    onChange={(e) => setReallocateForm({ ...reallocateForm, bedNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  >
                    <option value="Bed 1">Bed 1</option>
                    <option value="Bed 2">Bed 2</option>
                    <option value="Bed 3">Bed 3</option>
                    <option value="Bed 4">Bed 4</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowReallocateModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Save Changes
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default HostelStudentsPage;

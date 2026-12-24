import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useLocation } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import { StatCard } from '../../components/ui/StatCard';
import {
  LayoutDashboard,
  Users,
  Home,
  BedDouble,
  CheckSquare,
  CalendarCheck,
  AlertCircle,
  AlertTriangle,
  UserCheck,
  Utensils,
  Bell,
  BarChart3,
  Search,
  Plus,
  Trash2,
  Printer,
  FileDown,
  CheckCircle2,
  Phone,
  X,
  Check,
  Sparkles,
  RefreshCw,
  Send,
  Calendar,
  Pin,
  Edit3,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { lookupStudentByRoll } from '../../utils/studentLookup';

export type HostelTab =
  | 'dashboard'
  | 'students'
  | 'rooms'
  | 'attendance'
  | 'outpass'
  | 'complaints'
  | 'visitors'
  | 'mess'
  | 'announcements'
  | 'reports';

interface Props {
  initialTab?: HostelTab;
}

export const HostelWardenPortal: React.FC<Props> = ({ initialTab = 'dashboard' }) => {
  const { user } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  // Determine active tab from URL query params, path, or prop
  const tabFromQuery = searchParams.get('tab') as HostelTab | null;
  const path = location.pathname.toLowerCase();
  const tabFromPath: HostelTab | null = path.includes('students')
    ? 'students'
    : path.includes('rooms')
    ? 'rooms'
    : path.includes('attendance')
    ? 'attendance'
    : path.includes('outpass')
    ? 'outpass'
    : path.includes('complaints')
    ? 'complaints'
    : path.includes('visitors')
    ? 'visitors'
    : path.includes('mess')
    ? 'mess'
    : path.includes('announcements')
    ? 'announcements'
    : path.includes('reports')
    ? 'reports'
    : null;

  const [activeTab, setActiveTab] = useState<HostelTab>(
    tabFromQuery || tabFromPath || initialTab
  );

  const handleTabChange = (tab: HostelTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  // -------------------------------------------------------------
  // Data States
  // -------------------------------------------------------------
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setActionMsg({ type, text });
    setTimeout(() => setActionMsg(null), 4500);
  };

  // Dashboard Stats
  const [dashboardData, setDashboardData] = useState<any>({
    stats: {
      totalResidents: 0,
      totalRooms: 0,
      totalBeds: 0,
      occupiedBeds: 0,
      vacantBeds: 0,
      occupancyRate: 0,
      presentCount: 0,
      absentCount: 0,
      onLeaveCount: 0,
      activeOutpassesCount: 0,
      openComplaintsCount: 0,
      inCampusVisitorsCount: 0,
    },
    recentOutpasses: [],
    recentComplaints: [],
    recentVisitors: [],
    recentAnnouncements: [],
  });

  // Module Entities
  const [residents, setResidents] = useState<any[]>([]);
  const [availableStudents, setAvailableStudents] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [outpasses, setOutpasses] = useState<any[]>([]);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [visitors, setVisitors] = useState<any[]>([]);
  const [visitorManagementEnabled, setVisitorManagementEnabled] = useState(false);
  const [visitorRules, setVisitorRules] = useState('');
  const [messMenu, setMessMenu] = useState<any>(null);
  const [announcements, setAnnouncements] = useState<any[]>([]);

  // Attendance state
  const [attendanceDate, setAttendanceDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [attendanceBlockFilter, setAttendanceBlockFilter] = useState('ALL');
  const [savingAttendance, setSavingAttendance] = useState(false);

  // -------------------------------------------------------------
  // Fetch Master Data
  // -------------------------------------------------------------
  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [
        dashRes,
        resRes,
        stuRes,
        rmRes,
        outRes,
        compRes,
        visRes,
        messRes,
        annRes,
      ] = await Promise.allSettled([
        API.get('/hostel/dashboard'),
        API.get('/hostel/residents'),
        API.get('/hostel/residents/available'),
        API.get('/hostel/rooms'),
        API.get('/hostel/outpass'),
        API.get('/hostel/complaints'),
        API.get('/hostel/visitors'),
        API.get('/hostel/mess'),
        API.get('/hostel/announcements'),
      ]);

      if (dashRes.status === 'fulfilled') {
        setDashboardData(dashRes.value.data);
        setVisitorManagementEnabled(Boolean(dashRes.value.data?.visitorManagementEnabled));
        setVisitorRules(dashRes.value.data?.visitorRules || '');
      }
      if (resRes.status === 'fulfilled') setResidents(resRes.value.data.residents || []);
      if (stuRes.status === 'fulfilled') setAvailableStudents(stuRes.value.data?.students || []);
      if (rmRes.status === 'fulfilled') setRooms(rmRes.value.data.rooms || []);
      if (outRes.status === 'fulfilled') setOutpasses(outRes.value.data.outpasses || []);
      if (compRes.status === 'fulfilled') setComplaints(compRes.value.data.complaints || []);
      if (visRes.status === 'fulfilled') setVisitors(visRes.value.data.visitors || []);
      else setVisitors([]);
      if (messRes.status === 'fulfilled') setMessMenu(messRes.value.data.mess || null);
      if (annRes.status === 'fulfilled') setAnnouncements(annRes.value.data.announcements || []);
    } catch (err) {
      console.error('Failed to load hostel data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Attendance by Date
  const fetchAttendance = async (dateStr: string) => {
    try {
      const res = await API.get('/hostel/attendance', { params: { date: dateStr } });
      setAttendanceRecords(res.data?.records || []);
    } catch (err) {
      console.error('Failed to fetch attendance for date:', err);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  useEffect(() => {
    if (activeTab === 'attendance') {
      fetchAttendance(attendanceDate);
    }
  }, [activeTab, attendanceDate]);

  // -------------------------------------------------------------
  // 1. DASHBOARD MODALS & ACTIONS
  // -------------------------------------------------------------

  // -------------------------------------------------------------
  // 2. RESIDENT MANAGEMENT MODALS & ACTIONS
  // -------------------------------------------------------------
  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [showReallocateModal, setShowReallocateModal] = useState(false);
  const [selectedResident, setSelectedResident] = useState<any>(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [residentBlockFilter, setResidentBlockFilter] = useState('ALL');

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
  const [submittingAllocate, setSubmittingAllocate] = useState(false);

  const [reallocateForm, setReallocateForm] = useState({
    blockName: '',
    roomNo: '',
    bedNo: '',
  });

  const handleAllocateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocateForm.studentId || !allocateForm.blockName || !allocateForm.roomNo) {
      showNotification('Select an institution student and an assigned room.', 'error');
      return;
    }
    setSubmittingAllocate(true);
    try {
      const res = await API.post('/hostel/residents', { studentId: allocateForm.studentId, blockName: allocateForm.blockName, roomNo: allocateForm.roomNo, bedNo: allocateForm.bedNo });
      const created = res.data?.allocation || res.data?.data;
      if (created) {
        setResidents((prev) => [created, ...prev.filter((r) => r._id !== created._id)]);
      }
      setResidentBlockFilter('ALL');
      setStudentSearch('');
      showNotification(res.data?.message || 'Resident allocated successfully!');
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
      await fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to allocate bed.', 'error');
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
      showNotification(res.data?.message || 'Resident transferred successfully!');
      setShowReallocateModal(false);
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to reallocate resident.', 'error');
    }
  };

  const handleVacateResident = async (resItem: any) => {
    if (!window.confirm(`Mark ${resItem.studentName} as checked out from ${resItem.blockName} (${resItem.roomNo})?`)) return;
    try {
      const res = await API.put(`/hostel/residents/${resItem._id}/vacate`);
      showNotification(res.data?.message || 'Resident checked out. Bed freed.');
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to vacate resident.', 'error');
    }
  };

  // -------------------------------------------------------------
  // 3. HOSTEL & ROOM MANAGEMENT ACTIONS & MODAL
  // -------------------------------------------------------------
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [roomSearch, setRoomSearch] = useState('');
  const [roomBlockFilter, setRoomBlockFilter] = useState('ALL');
  const [roomStatusFilter, setRoomStatusFilter] = useState('ALL');

  const [roomForm, setRoomForm] = useState({
    blockName: '',
    roomNo: '',
    floor: '1st Floor',
    roomType: 'Double',
    capacity: 2,
    amenities: '',
    wardenName: '',
    wardenPhone: '',
    curfewTime: '09:30 PM',
  });
  const [submittingRoom, setSubmittingRoom] = useState(false);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomForm.roomNo.trim()) {
      showNotification('Room number is required.', 'error');
      return;
    }
    setSubmittingRoom(true);
    try {
      const payload = {
        ...roomForm,
        amenities: roomForm.amenities.split(',').map((s) => s.trim()).filter(Boolean),
      };
      const res = await API.post('/hostel/rooms', payload);
      showNotification(res.data?.message || 'Room added to hostel inventory!');
      setShowRoomModal(false);
      setRoomForm({
        blockName: 'Block A',
        roomNo: '',
        floor: '1st Floor',
        roomType: 'Double',
        capacity: 2,
        amenities: 'Wi-Fi, Attached Bath, Study Table',
        wardenName: '',
        wardenPhone: '',
        curfewTime: '09:30 PM',
      });
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to add room.', 'error');
    } finally {
      setSubmittingRoom(false);
    }
  };

  const handleToggleRoomMaintenance = async (rm: any) => {
    const nextStatus = rm.status === 'MAINTENANCE' ? 'AVAILABLE' : 'MAINTENANCE';
    try {
      await API.put(`/hostel/rooms/${rm._id}`, { status: nextStatus });
      showNotification(`Room ${rm.roomNo} status changed to ${nextStatus}.`);
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to update room.', 'error');
    }
  };

  const handleDeleteRoom = async (rm: any) => {
    if (!window.confirm(`Delete ${rm.roomNo} from ${rm.blockName}?`)) return;
    try {
      await API.delete(`/hostel/rooms/${rm._id}`);
      showNotification(`Room ${rm.roomNo} removed from inventory.`);
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to delete room.', 'error');
    }
  };

  // -------------------------------------------------------------
  // 4. HOSTEL ATTENDANCE ACTIONS
  // -------------------------------------------------------------
  const handleSetStatusForStudent = (idx: number, status: 'PRESENT' | 'ABSENT' | 'ON_LEAVE' | 'LATE') => {
    setAttendanceRecords((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], status };
      return next;
    });
  };

  const handleMarkAllPresent = () => {
    setAttendanceRecords((prev) =>
      prev.map((r) => ({ ...r, status: 'PRESENT', remarks: 'Biometric verified at curfew' }))
    );
    showNotification('All resident roll-call marked as PRESENT.');
  };

  const handleSaveAttendance = async () => {
    if (attendanceRecords.length === 0) {
      showNotification('No attendance records to save.', 'error');
      return;
    }
    setSavingAttendance(true);
    try {
      const res = await API.post('/hostel/attendance', {
        date: attendanceDate,
        records: attendanceRecords,
        verifiedBy: user?.name || 'Chief Hostel Warden',
      });
      showNotification(res.data?.message || 'Night roll call saved successfully!');
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to save attendance.', 'error');
    } finally {
      setSavingAttendance(false);
    }
  };

  // -------------------------------------------------------------
  // 5. LEAVE & OUTPASS ACTIONS & PRINTABLE PASS
  // -------------------------------------------------------------
  const [showOutpassModal, setShowOutpassModal] = useState(false);
  const [outpassFilter, setOutpassFilter] = useState<'ALL' | 'APPROVED' | 'PENDING' | 'RETURNED' | 'OVERSTAYED'>('ALL');
  const [outpassSearch, setOutpassSearch] = useState('');
  const [showPrintPassModal, setShowPrintPassModal] = useState(false);
  const [selectedPass, setSelectedPass] = useState<any>(null);

  const [outpassForm, setOutpassForm] = useState({
    studentName: '',
    studentRoll: '',
    roomNo: '',
    blockName: '',
    outpassType: 'DAY_OUT',
    departureDate: new Date().toISOString().split('T')[0],
    departureTime: '04:00 PM',
    expectedReturnDate: new Date().toISOString().split('T')[0],
    expectedReturnTime: '08:30 PM',
    reason: '',
    guardianContact: '',
  });
  const [submittingOutpass, setSubmittingOutpass] = useState(false);

  const handleCreateOutpassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outpassForm.studentName || !outpassForm.reason) {
      showNotification('Student name and reason are required.', 'error');
      return;
    }
    setSubmittingOutpass(true);
    try {
      const res = await API.post('/hostel/outpass', outpassForm);
      showNotification(res.data?.message || 'Gate pass created successfully!');
      setShowOutpassModal(false);
      setOutpassForm({
        studentName: '',
        studentRoll: '',
        roomNo: '',
        blockName: '',
        outpassType: 'DAY_OUT',
        departureDate: new Date().toISOString().split('T')[0],
        departureTime: '04:00 PM',
        expectedReturnDate: new Date().toISOString().split('T')[0],
        expectedReturnTime: '08:30 PM',
        reason: '',
        guardianContact: '',
      });
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to issue gate pass.', 'error');
    } finally {
      setSubmittingOutpass(false);
    }
  };

  const handleUpdateOutpassStatus = async (id: string, status: string) => {
    try {
      const res = await API.put(`/hostel/outpass/${id}/status`, { status });
      showNotification(res.data?.message || `Outpass marked as ${status}.`);
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to update outpass.', 'error');
    }
  };

  const handlePrintPass = (pass: any) => {
    setSelectedPass(pass);
    setShowPrintPassModal(true);
  };

  // -------------------------------------------------------------
  // 6. COMPLAINTS & MAINTENANCE ACTIONS
  // -------------------------------------------------------------
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [complaintCategoryFilter, setComplaintCategoryFilter] = useState('ALL');
  const [complaintStatusFilter, setComplaintStatusFilter] = useState('ALL');
  const [complaintSearch, setComplaintSearch] = useState('');

  const [complaintForm, setComplaintForm] = useState({
    residentName: '',
    residentRoll: '',
    roomNo: '',
    blockName: '',
    category: 'Electrical',
    priority: 'MEDIUM',
    description: '',
    assignedStaff: '',
  });
  const [submittingComplaint, setSubmittingComplaint] = useState(false);

  const handleCreateComplaintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintForm.residentName || !complaintForm.description) {
      showNotification('Resident name and description are required.', 'error');
      return;
    }
    setSubmittingComplaint(true);
    try {
      const res = await API.post('/hostel/complaints', complaintForm);
      showNotification(res.data?.message || 'Complaint ticket registered!');
      setShowComplaintModal(false);
      setComplaintForm({
        residentName: '',
        residentRoll: '',
        roomNo: '',
        blockName: '',
        category: 'Electrical',
        priority: 'MEDIUM',
        description: '',
        assignedStaff: '',
      });
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to log complaint.', 'error');
    } finally {
      setSubmittingComplaint(false);
    }
  };

  const handleResolveComplaint = async (id: string) => {
    const note = window.prompt('Enter resolution note:', 'Repaired and verified operational.');
    if (note === null) return;
    try {
      const res = await API.put(`/hostel/complaints/${id}/status`, {
        status: 'RESOLVED',
        resolutionNote: note,
      });
      showNotification(res.data?.message || 'Complaint marked as resolved.');
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to update complaint.', 'error');
    }
  };

  // -------------------------------------------------------------
  // 7. VISITOR MANAGEMENT ACTIONS & PASS
  // -------------------------------------------------------------
  const [showVisitorModal, setShowVisitorModal] = useState(false);
  const [visitorFilter, setVisitorFilter] = useState<'ALL' | 'IN_CAMPUS' | 'CHECKED_OUT'>('ALL');
  const [visitorSearch, setVisitorSearch] = useState('');
  const [showPrintVisitorModal, setShowPrintVisitorModal] = useState(false);
  const [selectedVisitor, setSelectedVisitor] = useState<any>(null);

  const [visitorForm, setVisitorForm] = useState({
    visitorName: '',
    visitorPhone: '',
    idProofType: 'Aadhaar Card',
    relationship: 'Father',
    residentName: '',
    residentRoll: '',
    roomNo: '',
    blockName: '',
    purpose: '',
  });
  const [submittingVisitor, setSubmittingVisitor] = useState(false);

  const handleCreateVisitorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitorForm.visitorName || !visitorForm.visitorPhone || !visitorForm.residentName) {
      showNotification('Visitor Name, Phone, and Resident Student are required.', 'error');
      return;
    }
    setSubmittingVisitor(true);
    try {
      const res = await API.post('/hostel/visitors', visitorForm);
      showNotification(res.data?.message || 'Visitor checked in successfully!');
      setShowVisitorModal(false);
      setVisitorForm({
        visitorName: '',
        visitorPhone: '',
        idProofType: 'Aadhaar Card',
        relationship: 'Father',
        residentName: '',
        residentRoll: '',
        roomNo: '',
        blockName: '',
        purpose: '',
      });
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to check in visitor.', 'error');
    } finally {
      setSubmittingVisitor(false);
    }
  };

  const handleCheckOutVisitor = async (id: string) => {
    try {
      const res = await API.put(`/hostel/visitors/${id}/checkout`);
      showNotification(res.data?.message || 'Visitor marked as checked out.');
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to check out visitor.', 'error');
    }
  };

  const handlePrintVisitor = (vis: any) => {
    setSelectedVisitor(vis);
    setShowPrintVisitorModal(true);
  };

  // -------------------------------------------------------------
  // 8. MESS MANAGEMENT ACTIONS & TIMETABLE
  // -------------------------------------------------------------
  const [selectedMessDay, setSelectedMessDay] = useState('Monday');
  const [showEditMessModal, setShowEditMessModal] = useState(false);
  const [messEditForm, setMessEditForm] = useState<any>({
    breakfast: '',
    lunch: '',
    snacks: '',
    dinner: '',
    specialDiet: '',
  });

  const currentDaySchedule = useMemo(() => {
    if (!messMenu || !messMenu.schedule) return null;
    return messMenu.schedule.find((s: any) => s.day === selectedMessDay) || messMenu.schedule[0];
  }, [messMenu, selectedMessDay]);

  const handleOpenEditMess = () => {
    if (currentDaySchedule) {
      setMessEditForm({
        breakfast: currentDaySchedule.breakfast,
        lunch: currentDaySchedule.lunch,
        snacks: currentDaySchedule.snacks,
        dinner: currentDaySchedule.dinner,
        specialDiet: currentDaySchedule.specialDiet || '',
      });
      setShowEditMessModal(true);
    }
  };

  const handleSaveMessDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messMenu) return;
    try {
      const updatedSchedule = messMenu.schedule.map((item: any) => {
        if (item.day === selectedMessDay) {
          return { ...item, ...messEditForm };
        }
        return item;
      });
      const res = await API.put('/hostel/mess', {
        schedule: updatedSchedule,
        timings: messMenu.timings,
        specialNotices: messMenu.specialNotices,
      });
      showNotification(res.data?.message || `Mess menu for ${selectedMessDay} updated!`);
      setShowEditMessModal(false);
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to update mess menu.', 'error');
    }
  };

  // -------------------------------------------------------------
  // 9. ANNOUNCEMENTS & NOTIFICATIONS ACTIONS
  // -------------------------------------------------------------
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [announcementCategoryFilter, setAnnouncementCategoryFilter] = useState('ALL');
  const [announcementForm, setAnnouncementForm] = useState({
    title: '',
    category: 'General',
    targetAudience: 'All Hostel Blocks',
    priority: 'NORMAL',
    content: '',
    postedBy: user?.name || 'Chief Hostel Warden',
    isPinned: false,
  });
  const [submittingAnnouncement, setSubmittingAnnouncement] = useState(false);

  const handleCreateAnnouncementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementForm.title || !announcementForm.content) {
      showNotification('Title and content are required.', 'error');
      return;
    }
    setSubmittingAnnouncement(true);
    try {
      const res = await API.post('/hostel/announcements', announcementForm);
      showNotification(res.data?.message || 'Announcement broadcasted!');
      setShowAnnouncementModal(false);
      setAnnouncementForm({
        title: '',
        category: 'General',
        targetAudience: 'All Hostel Blocks',
        priority: 'NORMAL',
        content: '',
        postedBy: user?.name || 'Chief Hostel Warden',
        isPinned: false,
      });
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to post notice.', 'error');
    } finally {
      setSubmittingAnnouncement(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!window.confirm('Delete this hostel announcement?')) return;
    try {
      await API.delete(`/hostel/announcements/${id}`);
      showNotification('Announcement deleted.');
      fetchAllData();
    } catch (err: any) {
      showNotification(err.response?.data?.message || 'Failed to delete notice.', 'error');
    }
  };

  // -------------------------------------------------------------
  // 10. REPORTS & EXPORTS
  // -------------------------------------------------------------
  const exportToCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const content = [
      headers.join(','),
      ...rows.map((row) =>
        row
          .map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`)
          .join(',')
      ),
    ].join('\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification(`Exported ${filename} successfully!`);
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
    exportToCsv(`hostel_night_attendance_${attendanceDate}.csv`, headers, rows);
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

  // -------------------------------------------------------------
  // RENDER
  // -------------------------------------------------------------
  return (
    <div className="space-y-6">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Hostel Warden Portal</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              <Sparkles className="w-3 h-3 text-emerald-600" /> Live Database
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Complete institutional campus residency operations: rooms, attendance, outpasses, complaints, visitors, and dining
          </p>
        </div>

        <div className="flex items-center gap-2">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchAllData}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowAllocateModal(true)}
          >
            Allocate Bed
          </PillButton>
        </div>
      </div>

      {/* Global Notification Banner */}
      {actionMsg && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between shadow-xs transition-all ${
            actionMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{actionMsg.text}</span>
          </div>
          <button onClick={() => setActionMsg(null)} className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 10-SECTION WARDEN NAVIGATION TAB BAR */}
      {/* ------------------------------------------------------------- */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 overflow-x-auto pb-1 scrollbar-none">
        {/* 1. Dashboard */}
        <button
          onClick={() => handleTabChange('dashboard')}
          className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
            activeTab === 'dashboard'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>Dashboard</span>
        </button>

        {/* 2. Hostel Students */}
        <button
          onClick={() => handleTabChange('students')}
          className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
            activeTab === 'students'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Hostel Students</span>
          <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-[#D1FAE5] text-[#292D32]">
            {residents.length}
          </span>
        </button>

        {/* 3. Hostel & Room Management */}
        <button
          onClick={() => handleTabChange('rooms')}
          className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
            activeTab === 'rooms'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Rooms & Blocks</span>
          <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700">
            {rooms.length}
          </span>
        </button>

        {/* 4. Hostel Attendance */}
        <button
          onClick={() => handleTabChange('attendance')}
          className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
            activeTab === 'attendance'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          <span>Hostel Attendance</span>
        </button>

        {/* 5. Leave & Outpass */}
        <button
          onClick={() => handleTabChange('outpass')}
          className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
            activeTab === 'outpass'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <CalendarCheck className="w-4 h-4" />
          <span>Leave & Outpass</span>
          {dashboardData.stats.activeOutpassesCount > 0 && (
            <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800">
              {dashboardData.stats.activeOutpassesCount} Out
            </span>
          )}
        </button>

        {/* 6. Complaints & Maintenance */}
        <button
          onClick={() => handleTabChange('complaints')}
          className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
            activeTab === 'complaints'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Complaints</span>
          {dashboardData.stats.openComplaintsCount > 0 && (
            <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-800 animate-pulse">
              {dashboardData.stats.openComplaintsCount} Open
            </span>
          )}
        </button>

        {/* 7. Visitor Management */}
        {visitorManagementEnabled && <button
          onClick={() => handleTabChange('visitors')}
          className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
            activeTab === 'visitors'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>Visitors</span>
          {dashboardData.stats.inCampusVisitorsCount > 0 && (
            <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800">
              {dashboardData.stats.inCampusVisitorsCount} Inside
            </span>
          )}
        </button>}

        {/* 8. Mess Management */}
        <button
          onClick={() => handleTabChange('mess')}
          className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
            activeTab === 'mess'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Utensils className="w-4 h-4" />
          <span>Mess Menu</span>
        </button>

        {/* 9. Announcements & Notifications */}
        <button
          onClick={() => handleTabChange('announcements')}
          className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
            activeTab === 'announcements'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>Announcements</span>
        </button>

        {/* 10. Reports */}
        <button
          onClick={() => handleTabChange('reports')}
          className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 cursor-pointer ${
            activeTab === 'reports'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/60 font-black'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Reports</span>
        </button>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 1. DASHBOARD TAB */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard
              title="Total Residents"
              value={dashboardData.stats.totalResidents || residents.length}
              icon={<Users className="w-5 h-5" />}
              colorScheme="indigo"
              badgeText="Active Students"
            />
            <StatCard
              title="Bed Occupancy"
              value={`${dashboardData.stats.occupancyRate || 0}%`}
              change={`${dashboardData.stats.occupiedBeds || 0} / ${dashboardData.stats.totalBeds || 0} Beds`}
              icon={<BedDouble className="w-5 h-5" />}
              colorScheme="blue"
              badgeText="Capacity"
            />
            <StatCard
              title="Available Vacancies"
              value={`${dashboardData.stats.vacantBeds || 0} Beds`}
              icon={<Home className="w-5 h-5" />}
              colorScheme="green"
              badgeText="Ready to Allocate"
            />
            <StatCard
              title="Open Maintenance"
              value={`${dashboardData.stats.openComplaintsCount || 0} Tickets`}
              icon={<AlertTriangle className="w-5 h-5" />}
              colorScheme="amber"
              badgeText="Facilities"
            />
          </div>

          {/* Operational Quick Actions Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <button
              onClick={() => handleTabChange('students')}
              className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-xs transition-all text-left group cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-[#ECFDF5] text-[#078653] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                <Users className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold text-slate-800">Residents</h4>
              <p className="text-[10px] text-slate-400">View roster</p>
            </button>

            <button
              onClick={() => handleTabChange('rooms')}
              className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-xs transition-all text-left group cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-[#F1F5F9] text-[#292D32] flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                <Home className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold text-slate-800">Rooms & Beds</h4>
              <p className="text-[10px] text-slate-400">Manage vacancies</p>
            </button>

            <button
              onClick={() => handleTabChange('attendance')}
              className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-xs transition-all text-left group cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                <CheckSquare className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold text-slate-800">Night Attendance</h4>
              <p className="text-[10px] text-slate-400">Roll call log</p>
            </button>

            <button
              onClick={() => handleTabChange('outpass')}
              className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-xs transition-all text-left group cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                <CalendarCheck className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold text-slate-800">Gate Passes</h4>
              <p className="text-[10px] text-slate-400">Issue outpasses</p>
            </button>

            <button
              onClick={() => handleTabChange('visitors')}
              className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-xs transition-all text-left group cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                <UserCheck className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold text-slate-800">Visitor Desk</h4>
              <p className="text-[10px] text-slate-400">Check in guests</p>
            </button>

            <button
              onClick={() => handleTabChange('mess')}
              className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-emerald-400 hover:shadow-xs transition-all text-left group cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                <Utensils className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-bold text-slate-800">Dining & Mess</h4>
              <p className="text-[10px] text-slate-400">Weekly schedule</p>
            </button>
          </div>

          {/* Active Gate & Maintenance Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Active Outpasses */}
            <ElevatedCard
              hoverable={false}
              title="Active Gate Passes (Currently Out)"
              subtitle="Students with approved outpass expected to return before curfew"
              action={
                <PillButton
                  variant="outline"
                  size="sm"
                  onClick={() => handleTabChange('outpass')}
                  icon={<ArrowRight className="w-3.5 h-3.5" />}
                >
                  All Outpasses
                </PillButton>
              }
            >
              {dashboardData.recentOutpasses.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">All residents are inside the campus blocks.</p>
              ) : (
                <div className="space-y-3 text-xs">
                  {dashboardData.recentOutpasses.slice(0, 4).map((op: any) => (
                    <div
                      key={op._id}
                      className="p-3 rounded-2xl border border-slate-100 bg-slate-50 flex items-center justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{op.studentName}</span>
                          <span className="text-[10px] font-mono text-slate-500">{op.passNumber}</span>
                          <Badge variant={op.status === 'APPROVED' ? 'amber' : op.status === 'RETURNED' ? 'green' : 'neutral'}>
                            {op.status}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {op.blockName} • Return Expected: <strong>{op.expectedReturnTime}</strong> ({op.expectedReturnDate})
                        </p>
                      </div>
                      {op.status === 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateOutpassStatus(op._id, 'RETURNED')}
                          className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white font-bold text-[10px] hover:bg-emerald-700"
                        >
                          Mark Returned
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </ElevatedCard>

            {/* Maintenance Complaints */}
            <ElevatedCard
              hoverable={false}
              title="Recent Maintenance Requests"
              subtitle="Track resolution progress on plumbing, electrical, and facility tickets"
              action={
                <PillButton
                  variant="outline"
                  size="sm"
                  onClick={() => handleTabChange('complaints')}
                  icon={<ArrowRight className="w-3.5 h-3.5" />}
                >
                  All Complaints
                </PillButton>
              }
            >
              {dashboardData.recentComplaints.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">Zero open maintenance complaints.</p>
              ) : (
                <div className="space-y-3 text-xs">
                  {dashboardData.recentComplaints.slice(0, 4).map((c: any) => (
                    <div
                      key={c._id}
                      className="p-3 rounded-2xl border border-slate-100 bg-slate-50 flex items-center justify-between"
                    >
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
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. HOSTEL STUDENTS TAB */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'students' && (
        <div className="space-y-6">
          <ElevatedCard
            hoverable={false}
            title="Hostel Resident Students Directory"
            subtitle="Complete institutional roster of enrolled students residing in campus hostel blocks"
            action={
              <div className="flex flex-wrap items-center gap-3">
                {/* Block Filter */}
                <select
                  value={residentBlockFilter}
                  onChange={(e) => setResidentBlockFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="ALL">All Blocks</option>
                  {Array.from(new Set([...rooms.map((r: any) => r.blockName), ...residents.map((r: any) => r.blockName)].filter(Boolean))).map((block) => (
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

                <PillButton
                  variant="green"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => setShowAllocateModal(true)}
                >
                  Allocate Resident
                </PillButton>
              </div>
            }
          >
            {residents.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-slate-500">
                <Users className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-800">No hostel residents found.</p>
                <p className="text-xs text-slate-400">Click &quot;Allocate Resident&quot; to assign a student to a hostel room.</p>
              </div>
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
                    {residents
                      .filter((r) => {
                        const matchBlock = residentBlockFilter === 'ALL' || r.blockName === residentBlockFilter;
                        const matchSearch =
                          (r.studentName || '').toLowerCase().includes(studentSearch.toLowerCase()) ||
                          (r.studentRoll || '').toLowerCase().includes(studentSearch.toLowerCase()) ||
                          (r.roomNo || '').toLowerCase().includes(studentSearch.toLowerCase());
                        return matchBlock && matchSearch;
                      })
                      .map((item) => (
                        <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-700">{item.studentRoll}</td>
                          <td className="py-3 px-3">
                            <p className="font-bold text-slate-900">{item.studentName}</p>
                            <p className="text-[11px] text-slate-500">
                              {item.gradeClass} ({item.section})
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
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 3. HOSTEL & ROOM MANAGEMENT TAB */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'rooms' && (
        <div className="space-y-6">
          <ElevatedCard
            hoverable={false}
            title="Campus Hostel Buildings & Room Inventory"
            subtitle="Monitor real-time room capacity, bed vacancies, student occupants, and room amenities"
            action={
              <div className="flex flex-wrap items-center gap-3">
                {/* Block Filter */}
                <select
                  value={roomBlockFilter}
                  onChange={(e) => setRoomBlockFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="ALL">All Blocks</option>
                  {Array.from(new Set([...rooms.map((r: any) => r.blockName), ...residents.map((r: any) => r.blockName)].filter(Boolean))).map((block) => (
                    <option key={block} value={block}>{block}</option>
                  ))}
                </select>

                {/* Status Filter */}
                <select
                  value={roomStatusFilter}
                  onChange={(e) => setRoomStatusFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="AVAILABLE">Vacancies Available</option>
                  <option value="FULL">Fully Occupied</option>
                  <option value="MAINTENANCE">Maintenance</option>
                </select>

                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search room # or block..."
                    value={roomSearch}
                    onChange={(e) => setRoomSearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <PillButton
                  variant="green"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => setShowRoomModal(true)}
                >
                  Add Room
                </PillButton>
              </div>
            }
          >
            {rooms.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-slate-500">
                <Home className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-800">No rooms found.</p>
                <p className="text-xs text-slate-400">Click &quot;Add Room&quot; to register rooms into the hostel inventory.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {rooms
                  .filter((rm) => {
                    const matchBlock = roomBlockFilter === 'ALL' || rm.blockName === roomBlockFilter;
                    const matchStatus = roomStatusFilter === 'ALL' || rm.status === roomStatusFilter;
                    const matchSearch =
                      (rm.roomNo || '').toLowerCase().includes(roomSearch.toLowerCase()) ||
                      (rm.blockName || '').toLowerCase().includes(roomSearch.toLowerCase());
                    return matchBlock && matchStatus && matchSearch;
                  })
                  .map((rm) => (
                    <div
                      key={rm._id}
                      className="p-5 rounded-3xl border border-slate-200/80 bg-white hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full">
                            {rm.floor}
                          </span>
                          <Badge variant={rm.status === 'FULL' ? 'red' : rm.status === 'MAINTENANCE' ? 'amber' : 'green'}>
                            {rm.status === 'FULL'
                              ? 'Fully Occupied'
                              : rm.status === 'MAINTENANCE'
                              ? 'Maintenance'
                              : `${rm.capacity - (rm.occupied || 0)} Beds Vacant`}
                          </Badge>
                        </div>

                        <div>
                          <h3 className="text-base font-black text-slate-900">{rm.roomNo}</h3>
                          <p className="text-xs text-slate-600 font-semibold">{rm.blockName}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Type: <strong>{rm.roomType} Sharing</strong> ({rm.occupied || 0} / {rm.capacity} Beds Occupied)
                          </p>
                        </div>

                        {/* Occupants Preview */}
                        {rm.occupants && rm.occupants.length > 0 && (
                          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                              Current Occupants:
                            </span>
                            {rm.occupants.map((occ: any, i: number) => (
                              <p key={i} className="text-[11px] font-semibold text-slate-700 flex justify-between">
                                <span>{occ.studentName} ({occ.bedNo || `Bed ${i + 1}`})</span>
                                <span className="font-mono text-slate-400">Roll: {occ.studentRoll}</span>
                              </p>
                            ))}
                          </div>
                        )}

                        {/* Amenities tags */}
                        {rm.amenities && rm.amenities.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {rm.amenities.map((am: string, idx: number) => (
                              <span
                                key={idx}
                                className="text-[10px] font-medium bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-md"
                              >
                                {am}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-[11px] text-slate-500">Curfew: {rm.curfewTime || '09:30 PM'}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleRoomMaintenance(rm)}
                            className="text-xs font-bold text-slate-500 hover:text-amber-700 px-2 py-1 rounded-lg hover:bg-amber-50"
                          >
                            {rm.status === 'MAINTENANCE' ? 'Set Available' : 'Maintenance'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRoom(rm)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Delete Room"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 4. HOSTEL ATTENDANCE TAB */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          <ElevatedCard
            hoverable={false}
            title="Night Curfew Roll Call & Attendance Verification"
            subtitle="Verify physical resident presence before night curfew lockdown"
            action={
              <div className="flex flex-wrap items-center gap-3">
                {/* Date Picker */}
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="date"
                    value={attendanceDate}
                    onChange={(e) => setAttendanceDate(e.target.value)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Block Filter */}
                <select
                  value={attendanceBlockFilter}
                  onChange={(e) => setAttendanceBlockFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="ALL">All Campus Blocks</option>
                  {Array.from(new Set([...rooms.map((r: any) => r.blockName), ...residents.map((r: any) => r.blockName)].filter(Boolean))).map((block) => (
                    <option key={block} value={block}>{block}</option>
                  ))}
                </select>

                <PillButton
                  variant="outline"
                  size="sm"
                  onClick={handleMarkAllPresent}
                  icon={<Check className="w-4 h-4 text-emerald-600" />}
                >
                  Mark All Present
                </PillButton>

                <PillButton
                  variant="green"
                  size="sm"
                  disabled={savingAttendance}
                  onClick={handleSaveAttendance}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {savingAttendance ? 'Saving...' : 'Save & Submit Attendance'}
                </PillButton>
              </div>
            }
          >
            {attendanceRecords.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-slate-500">
                <CheckSquare className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-800">No attendance roster records loaded for this date.</p>
                <p className="text-xs text-slate-400">Ensure active residents exist in the directory.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="py-3 px-3">Roll No</th>
                      <th className="py-3 px-3">Resident Student</th>
                      <th className="py-3 px-3">Room & Block</th>
                      <th className="py-3 px-3">Attendance Status</th>
                      <th className="py-3 px-3">Check Time</th>
                      <th className="py-3 px-3">Warden Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attendanceRecords
                      .filter((r) => attendanceBlockFilter === 'ALL' || r.blockName === attendanceBlockFilter)
                      .map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-700">{item.studentRoll}</td>
                          <td className="py-3 px-3 font-bold text-slate-900">{item.studentName}</td>
                          <td className="py-3 px-3 text-slate-600">{item.blockName} / {item.roomNo}</td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5">
                              {(['PRESENT', 'ABSENT', 'ON_LEAVE', 'LATE'] as const).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => handleSetStatusForStudent(idx, st)}
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                                    item.status === st
                                      ? st === 'PRESENT'
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                        : st === 'ABSENT'
                                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                                        : st === 'ON_LEAVE'
                                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                                        : 'bg-[#292D32] text-white border-[#292D32] shadow-xs'
                                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                  }`}
                                >
                                  {st === 'ON_LEAVE' ? 'Leave' : st}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-500 font-mono">{item.time || '09:30 PM'}</td>
                          <td className="py-3 px-3">
                            <input
                              type="text"
                              value={item.remarks || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setAttendanceRecords((prev) => {
                                  const next = [...prev];
                                  next[idx] = { ...next[idx], remarks: val };
                                  return next;
                                });
                              }}
                              placeholder="Notes / Curfew exemption..."
                              className="w-full px-2 py-1 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                            />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 5. LEAVE & OUTPASS TAB */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'outpass' && (
        <div className="space-y-6">
          <ElevatedCard
            hoverable={false}
            title="Gate Pass & Student Outpass Registry"
            subtitle="Manage day outs, night outs, weekend home visits, and campus security gate clearance"
            action={
              <div className="flex flex-wrap items-center gap-3">
                {/* Status Filter */}
                <div className="flex items-center rounded-xl bg-slate-100 p-0.5 text-xs font-bold">
                  {(['ALL', 'APPROVED', 'PENDING', 'RETURNED', 'OVERSTAYED'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOutpassFilter(st)}
                      className={`px-3 py-1 rounded-lg transition-all ${
                        outpassFilter === st
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {st === 'ALL' ? 'All Outpasses' : st}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search outpasses..."
                    value={outpassSearch}
                    onChange={(e) => setOutpassSearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <PillButton
                  variant="green"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => setShowOutpassModal(true)}
                >
                  Issue Gate Pass
                </PillButton>
              </div>
            }
          >
            {outpasses.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-slate-500">
                <CalendarCheck className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-800">Zero active outpass records.</p>
                <p className="text-xs text-slate-400">Click &quot;Issue Gate Pass&quot; to authorize an outpass request.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="py-3 px-3">Pass ID</th>
                      <th className="py-3 px-3">Resident Student</th>
                      <th className="py-3 px-3">Outpass Type</th>
                      <th className="py-3 px-3">Departure</th>
                      <th className="py-3 px-3">Expected In</th>
                      <th className="py-3 px-3">Purpose</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {outpasses
                      .filter((o) => {
                        const matchStatus = outpassFilter === 'ALL' || o.status === outpassFilter;
                        const matchSearch =
                          (o.studentName || '').toLowerCase().includes(outpassSearch.toLowerCase()) ||
                          (o.studentRoll || '').toLowerCase().includes(outpassSearch.toLowerCase()) ||
                          (o.passNumber || '').toLowerCase().includes(outpassSearch.toLowerCase());
                        return matchStatus && matchSearch;
                      })
                      .map((item) => (
                        <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-800">{item.passNumber}</td>
                          <td className="py-3 px-3">
                            <p className="font-bold text-slate-900">{item.studentName}</p>
                            <p className="text-[11px] text-slate-500">
                              Roll: {item.studentRoll} • {item.roomNo}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <span className="font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-full text-[10px]">
                              {item.outpassType}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {item.departureDate} <span className="text-[10px] text-slate-400 block">{item.departureTime}</span>
                          </td>
                          <td className="py-3 px-3 font-bold text-slate-900">
                            {item.expectedReturnDate}{' '}
                            <span className="text-[10px] text-amber-700 block">{item.expectedReturnTime}</span>
                          </td>
                          <td className="py-3 px-3 text-slate-600 max-w-xs truncate">{item.reason}</td>
                          <td className="py-3 px-3">
                            <Badge
                              variant={
                                item.status === 'APPROVED'
                                  ? 'amber'
                                  : item.status === 'RETURNED'
                                  ? 'green'
                                  : item.status === 'REJECTED'
                                  ? 'red'
                                  : 'blue'
                              }
                            >
                              {item.status === 'APPROVED' ? 'Out (Approved)' : item.status}
                            </Badge>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {item.status === 'APPROVED' && (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateOutpassStatus(item._id, 'RETURNED')}
                                  className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white font-bold text-[10px] hover:bg-emerald-700"
                                >
                                  Mark In
                                </button>
                              )}
                              <PillButton
                                variant="outline"
                                size="sm"
                                icon={<Printer className="w-3.5 h-3.5" />}
                                onClick={() => handlePrintPass(item)}
                              >
                                Print Pass
                              </PillButton>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 6. COMPLAINTS & MAINTENANCE TAB */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'complaints' && (
        <div className="space-y-6">
          <ElevatedCard
            hoverable={false}
            title="Hostel Facility Complaints & Maintenance Logs"
            subtitle="Track electrical, plumbing, carpentry, and housekeeping issues with technician assignment"
            action={
              <div className="flex flex-wrap items-center gap-3">
                {/* Category Filter */}
                <select
                  value={complaintCategoryFilter}
                  onChange={(e) => setComplaintCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="ALL">All Categories</option>
                  <option value="Electrical">Electrical</option>
                  <option value="Plumbing">Plumbing</option>
                  <option value="Carpentry">Carpentry</option>
                  <option value="Wi-Fi">Wi-Fi / Internet</option>
                  <option value="Cleanliness">Cleanliness</option>
                </select>

                {/* Status Filter */}
                <select
                  value={complaintStatusFilter}
                  onChange={(e) => setComplaintStatusFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="OPEN">Open Tickets</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="RESOLVED">Resolved</option>
                </select>

                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search tickets..."
                    value={complaintSearch}
                    onChange={(e) => setComplaintSearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <PillButton
                  variant="green"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => setShowComplaintModal(true)}
                >
                  Log Complaint
                </PillButton>
              </div>
            }
          >
            {complaints.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-slate-500">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <p className="text-xs font-bold text-slate-800">Zero open maintenance complaints.</p>
                <p className="text-xs text-slate-400">All campus hostel facilities and utilities are fully functional.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="py-3 px-3">Ticket ID</th>
                      <th className="py-3 px-3">Resident & Room</th>
                      <th className="py-3 px-3">Category</th>
                      <th className="py-3 px-3">Priority</th>
                      <th className="py-3 px-3">Description</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Assigned Staff</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {complaints
                      .filter((c) => {
                        const matchCat = complaintCategoryFilter === 'ALL' || c.category === complaintCategoryFilter;
                        const matchStatus = complaintStatusFilter === 'ALL' || c.status === complaintStatusFilter;
                        const matchSearch =
                          (c.ticketId || '').toLowerCase().includes(complaintSearch.toLowerCase()) ||
                          (c.residentName || '').toLowerCase().includes(complaintSearch.toLowerCase()) ||
                          (c.roomNo || '').toLowerCase().includes(complaintSearch.toLowerCase());
                        return matchCat && matchStatus && matchSearch;
                      })
                      .map((item) => (
                        <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-800">{item.ticketId}</td>
                          <td className="py-3 px-3">
                            <p className="font-bold text-slate-900">{item.residentName}</p>
                            <p className="text-[11px] text-slate-500">{item.roomNo}</p>
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-800">{item.category}</td>
                          <td className="py-3 px-3">
                            <Badge
                              variant={
                                item.priority === 'URGENT'
                                  ? 'red'
                                  : item.priority === 'HIGH'
                                  ? 'amber'
                                  : 'blue'
                              }
                            >
                              {item.priority}
                            </Badge>
                          </td>
                          <td className="py-3 px-3 text-slate-700 max-w-xs">{item.description}</td>
                          <td className="py-3 px-3">
                            <Badge
                              variant={
                                item.status === 'OPEN'
                                  ? 'red'
                                  : item.status === 'IN_PROGRESS'
                                  ? 'amber'
                                  : 'green'
                              }
                            >
                              {item.status}
                            </Badge>
                          </td>
                          <td className="py-3 px-3 text-slate-600 text-[11px]">{item.assignedStaff || 'Maintenance Team'}</td>
                          <td className="py-3 px-3 text-right">
                            {item.status !== 'RESOLVED' && item.status !== 'CLOSED' ? (
                              <PillButton
                                variant="green"
                                size="sm"
                                onClick={() => handleResolveComplaint(item._id)}
                              >
                                Mark Resolved
                              </PillButton>
                            ) : (
                              <span className="text-[11px] text-emerald-700 font-bold">Resolved ✓</span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 7. VISITOR MANAGEMENT TAB */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'visitors' && visitorManagementEnabled && (
        <div className="space-y-6">
          {visitorRules && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4"><h3 className="text-xs font-black text-amber-900">Institution visitor rules</h3><p className="mt-1 whitespace-pre-line text-xs leading-5 text-amber-900">{visitorRules}</p></div>}
          <ElevatedCard
            hoverable={false}
            title="Campus Visitor & Guest Security Register"
            subtitle="Record and monitor parents, relatives, and external visitors entering campus residency blocks"
            action={
              <div className="flex flex-wrap items-center gap-3">
                {/* Status Filter */}
                <div className="flex items-center rounded-xl bg-slate-100 p-0.5 text-xs font-bold">
                  {(['ALL', 'IN_CAMPUS', 'CHECKED_OUT'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setVisitorFilter(st)}
                      className={`px-3 py-1 rounded-lg transition-all ${
                        visitorFilter === st
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {st === 'ALL' ? 'All Visitors' : st === 'IN_CAMPUS' ? 'In Campus Now' : 'Checked Out'}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search visitors..."
                    value={visitorSearch}
                    onChange={(e) => setVisitorSearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <PillButton
                  variant="green"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => setShowVisitorModal(true)}
                >
                  Check-in Visitor
                </PillButton>
              </div>
            }
          >
            {visitors.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-slate-500">
                <UserCheck className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-800">No visitors logged today.</p>
                <p className="text-xs text-slate-400">Click &quot;Check-in Visitor&quot; at the security desk to log entries.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="py-3 px-3">Pass No</th>
                      <th className="py-3 px-3">Visitor Name & Phone</th>
                      <th className="py-3 px-3">Relationship</th>
                      <th className="py-3 px-3">Resident Visited</th>
                      <th className="py-3 px-3">Entry Time</th>
                      <th className="py-3 px-3">Exit Time</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visitors
                      .filter((v) => {
                        const matchStatus = visitorFilter === 'ALL' || v.status === visitorFilter;
                        const matchSearch =
                          (v.visitorName || '').toLowerCase().includes(visitorSearch.toLowerCase()) ||
                          (v.residentName || '').toLowerCase().includes(visitorSearch.toLowerCase()) ||
                          (v.visitorPass || '').toLowerCase().includes(visitorSearch.toLowerCase());
                        return matchStatus && matchSearch;
                      })
                      .map((item) => (
                        <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-slate-800">{item.visitorPass}</td>
                          <td className="py-3 px-3">
                            <p className="font-bold text-slate-900">{item.visitorName}</p>
                            <a href={`tel:${item.visitorPhone}`} className="text-[11px] text-emerald-600">
                              {item.visitorPhone}
                            </a>
                          </td>
                          <td className="py-3 px-3 font-medium text-slate-700">{item.relationship}</td>
                          <td className="py-3 px-3">
                            <span className="font-bold text-slate-900">{item.residentName}</span>
                            <span className="text-[10px] text-slate-500 block">{item.roomNo}</span>
                          </td>
                          <td className="py-3 px-3 text-slate-700">
                            {item.checkInDate} <span className="text-[10px] text-slate-400 block">{item.checkInTime}</span>
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {item.checkOutTime ? (
                              <span>{item.checkOutTime}</span>
                            ) : (
                              <span className="text-[10px] text-emerald-700 font-bold">Inside Campus</span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <Badge variant={item.status === 'IN_CAMPUS' ? 'green' : 'neutral'}>
                              {item.status === 'IN_CAMPUS' ? 'In Campus' : 'Checked Out'}
                            </Badge>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {item.status === 'IN_CAMPUS' && (
                                <button
                                  type="button"
                                  onClick={() => handleCheckOutVisitor(item._id)}
                                  className="px-2.5 py-1 rounded-xl bg-slate-900 text-white font-bold text-[10px] hover:bg-slate-800"
                                >
                                  Check Out
                                </button>
                              )}
                              <PillButton
                                variant="outline"
                                size="sm"
                                icon={<Printer className="w-3.5 h-3.5" />}
                                onClick={() => handlePrintVisitor(item)}
                              >
                                Badge
                              </PillButton>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 8. MESS MANAGEMENT TAB */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'mess' && (
        <div className="space-y-6">
          {/* Day Selector Pills */}
          <div className="flex items-center justify-between gap-4 p-5 rounded-3xl bg-slate-900 text-white">
            <div>
              <h3 className="text-base font-black tracking-tight">Hostel Dining & Weekly Meal Menu</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Standardized hygienic nutrition prepared daily by campus food services
              </p>
            </div>
            <PillButton
              variant="green"
              size="sm"
              icon={<Edit3 className="w-4 h-4" />}
              onClick={handleOpenEditMess}
            >
              Update {selectedMessDay} Menu
            </PillButton>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedMessDay(day)}
                className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                  selectedMessDay === day
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {day}
              </button>
            ))}
          </div>

          {/* Meal Slots Grid */}
          {currentDaySchedule && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {/* Breakfast */}
              <ElevatedCard hoverable={false} className="p-5 space-y-3 border-t-4 border-t-amber-400">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full">
                    Breakfast
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">07:30 AM - 09:00 AM</span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">{currentDaySchedule.breakfast}</h4>
                <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                  Served hot with tea, coffee, and fresh milk
                </p>
              </ElevatedCard>

              {/* Lunch */}
              <ElevatedCard hoverable={false} className="p-5 space-y-3 border-t-4 border-t-emerald-500">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                    Lunch
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">12:30 PM - 02:30 PM</span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">{currentDaySchedule.lunch}</h4>
                <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                  Unlimited rice, fresh rotis, curd, and garden salad
                </p>
              </ElevatedCard>

              {/* Evening Snacks */}
              <ElevatedCard hoverable={false} className="p-5 space-y-3 border-t-4 border-t-[#078653]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-[#292D32] bg-[#ECFDF5] px-2.5 py-0.5 rounded-full">
                    Snacks
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">05:00 PM - 06:00 PM</span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">{currentDaySchedule.snacks}</h4>
                <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                  Evening refreshments and hot beverages
                </p>
              </ElevatedCard>

              {/* Dinner */}
              <ElevatedCard hoverable={false} className="p-5 space-y-3 border-t-4 border-t-[#292D32]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-[#292D32] bg-[#F1F5F9] px-2.5 py-0.5 rounded-full">
                    Dinner
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">08:00 PM - 09:30 PM</span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">{currentDaySchedule.dinner}</h4>
                <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                  Special Diet: {currentDaySchedule.specialDiet || 'Boiled eggs / Fruit bowl'}
                </p>
              </ElevatedCard>
            </div>
          )}

          {/* Mess Timings & Notice Box */}
          <div className="p-5 rounded-3xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold shrink-0">
                <Utensils className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900">Dining Hall Sanitation & Hygiene Standards</h4>
                <p className="text-[11px] text-slate-500">
                  Mess Committee food inspection verified weekly by Chief Medical Officer & Institutional Warden.
                </p>
              </div>
            </div>
            <PillButton
              variant="outline"
              size="sm"
              icon={<Printer className="w-3.5 h-3.5" />}
              onClick={() => window.print()}
            >
              Print Weekly Schedule
            </PillButton>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 9. ANNOUNCEMENTS & NOTIFICATIONS TAB */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'announcements' && (
        <div className="space-y-6">
          <ElevatedCard
            hoverable={false}
            title="Hostel Circulars & Warden Broadcasts"
            subtitle="Publish room inspection notices, curfew revisions, maintenance blackouts, and emergency instructions"
            action={
              <div className="flex items-center gap-3">
                <select
                  value={announcementCategoryFilter}
                  onChange={(e) => setAnnouncementCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="ALL">All Categories</option>
                  <option value="Curfew & Rules">Curfew & Rules</option>
                  <option value="Maintenance Alert">Maintenance Alert</option>
                  <option value="Mess & Dining">Mess & Dining</option>
                  <option value="Room Inspection">Room Inspection</option>
                </select>

                <PillButton
                  variant="green"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => setShowAnnouncementModal(true)}
                >
                  Post Announcement
                </PillButton>
              </div>
            }
          >
            {announcements.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-slate-500">
                <Bell className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-800">No hostel announcements posted.</p>
                <p className="text-xs text-slate-400">Click &quot;Post Announcement&quot; to broadcast a notice to residents.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {announcements
                  .filter((a) => announcementCategoryFilter === 'ALL' || a.category === announcementCategoryFilter)
                  .map((item) => (
                    <div
                      key={item._id}
                      className={`p-5 rounded-3xl border transition-all ${
                        item.priority === 'URGENT'
                          ? 'bg-rose-50/50 border-rose-200'
                          : item.isPinned
                          ? 'bg-amber-50/50 border-amber-200'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            {item.isPinned && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                                <Pin className="w-3 h-3" /> Pinned
                              </span>
                            )}
                            <Badge
                              variant={
                                item.priority === 'URGENT'
                                  ? 'red'
                                  : item.priority === 'HIGH'
                                  ? 'amber'
                                  : 'blue'
                              }
                            >
                              {item.priority}
                            </Badge>
                            <span className="text-[11px] font-bold text-slate-500 uppercase">
                              {item.category}
                            </span>
                          </div>
                          <h3 className="text-base font-black text-slate-900">{item.title}</h3>
                          <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{item.content}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteAnnouncement(item._id)}
                          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete notice"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                        <span>Audience: <strong>{item.targetAudience}</strong></span>
                        <span>
                          Posted by: {item.postedBy} • {item.date}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 10. REPORTS & EXPORTS TAB */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          {/* Light Website-Matched Exports Card */}
          <ElevatedCard
            hoverable={false}
            title="Institutional Hostel Data Exports"
            subtitle="Download verified audit logs, residency registries, gate logs, and maintenance records"
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <PillButton
                variant="outline"
                size="sm"
                icon={<FileDown className="w-4 h-4 text-emerald-600" />}
                onClick={exportOccupancyRoster}
              >
                Export Occupancy CSV
              </PillButton>
              <PillButton
                variant="outline"
                size="sm"
                icon={<FileDown className="w-4 h-4 text-[#078653]" />}
                onClick={exportAttendanceAudit}
              >
                Export Attendance CSV
              </PillButton>
              <PillButton
                variant="outline"
                size="sm"
                icon={<FileDown className="w-4 h-4 text-[#292D32]" />}
                onClick={exportOutpassRegister}
              >
                Export Outpass CSV
              </PillButton>
              <PillButton
                variant="outline"
                size="sm"
                icon={<FileDown className="w-4 h-4 text-amber-600" />}
                onClick={exportMaintenanceReport}
              >
                Export Complaints CSV
              </PillButton>
            </div>
          </ElevatedCard>

          {/* Operational Metrics Cards (Computed Live) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard
              title="Resident Occupancy"
              value={`${dashboardData.stats.occupancyRate || 0}%`}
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
              title="Curfew Roll-Call Rate"
              value={
                attendanceRecords.length > 0
                  ? `${((attendanceRecords.filter((r: any) => r.status === 'PRESENT').length / attendanceRecords.length) * 100).toFixed(1)}%`
                  : 'No Logs'
              }
              icon={<CheckSquare className="w-5 h-5" />}
              colorScheme="green"
              badgeText={`${attendanceRecords.length} Records`}
            />
            <StatCard
              title="Maintenance Resolved"
              value={`${complaints.filter((c: any) => c.status === 'RESOLVED').length} / ${complaints.length}`}
              icon={<AlertCircle className="w-5 h-5" />}
              colorScheme="amber"
              badgeText="Ticket Closure"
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
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No hostel blocks or rooms found in database. Add rooms to view block occupancy.
                      </td>
                    </tr>
                  ) : (
                    Array.from(new Set(rooms.map((r) => r.blockName).filter(Boolean))).map((blkName: string, idx) => {
                      const blkRooms = rooms.filter((r) => r.blockName === blkName);
                      const totalB = blkRooms.reduce((sum, r) => sum + (r.capacity || 0), 0);
                      const occB = blkRooms.reduce((sum, r) => sum + (r.occupied || 0), 0);
                      const vacB = Math.max(0, totalB - occB);
                      const warden = blkRooms.find((r) => r.wardenName)?.wardenName || 'Unassigned';
                      const curfew = blkRooms.find((r) => r.curfewTime)?.curfewTime || '09:30 PM';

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
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 1: ALLOCATE RESIDENT MODAL */}
      {/* ------------------------------------------------------------- */}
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
              <label className="block font-bold text-slate-700">Institution hostel student *<select required value={allocateForm.studentId} onChange={(e) => {
                const student = availableStudents.find((item) => item._id === e.target.value);
                setAllocateForm((form) => ({ ...form, studentId: e.target.value, studentName: student?.name || '', studentRoll: student?.rollNo || student?.studentId || '', studentEmail: student?.email || '', studentPhone: student?.phone || '', gradeClass: student?.gradeClass || '', section: student?.section || '' }));
              }} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2"><option value="">Select enrolled hostel student</option>{availableStudents.map((student) => <option key={student._id} value={student._id}>{student.rollNo || student.studentId} · {student.name} · {student.gradeClass}{student.section ? `/${student.section}` : ''}</option>)}</select></label>
              <div className="rounded-xl bg-emerald-50 p-3 text-emerald-900">Confirm details: {allocateForm.studentName || 'Select a student'} · {allocateForm.studentRoll || '—'} · {allocateForm.gradeClass || '—'} / {allocateForm.section || '—'}</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Roll Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter roll number (auto-fills details)"
                    value={allocateForm.studentRoll}
                    onChange={async (e) => {
                      const val = e.target.value;
                      setAllocateForm((f) => ({ ...f, studentRoll: val }));
                      const matched = await lookupStudentByRoll(val, availableStudents);
                      if (matched) {
                        setAllocateForm((f) => ({
                          ...f,
                          studentId: matched._id,
                          studentRoll: val,
                          studentName: matched.name || f.studentName,
                          studentEmail: matched.email || f.studentEmail,
                          studentPhone: matched.phone || f.studentPhone,
                          gradeClass: matched.gradeClass || f.gradeClass,
                          section: matched.section || f.section,
                          guardianName: matched.parentName && matched.parentName !== 'Not specified' ? matched.parentName : f.guardianName,
                          guardianPhone: matched.phone || f.guardianPhone,
                        }));
                      }
                    }}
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
                    onChange={(e) => setAllocateForm({ ...allocateForm, studentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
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
                    onChange={(e) => setAllocateForm({ ...allocateForm, studentEmail: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Mobile Phone</label>
                  <input
                    type="text"
                    value={allocateForm.studentPhone}
                    onChange={(e) => setAllocateForm({ ...allocateForm, studentPhone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Hostel Block *</label>
                  <input
                    type="text"
                    required
                    list="warden-hostel-blocks"
                    placeholder="Enter or select block"
                    value={allocateForm.blockName}
                    onChange={(e) => setAllocateForm({ ...allocateForm, blockName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white font-medium"
                  />
                  <datalist id="warden-hostel-blocks">
                    {Array.from(new Set([...rooms.map((r: any) => r.blockName), ...residents.map((r: any) => r.blockName)].filter(Boolean))).map((block) => (
                      <option key={block} value={block} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="Room number"
                    value={allocateForm.roomNo}
                    onChange={(e) => setAllocateForm({ ...allocateForm, roomNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500 bg-white"
                  />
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
                    <option value="Bed 1">Bed 1</option>
                    <option value="Bed 2">Bed 2</option>
                    <option value="Bed 3">Bed 3</option>
                    <option value="Bed 4">Bed 4</option>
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

      {/* ------------------------------------------------------------- */}
      {/* MODAL 2: REALLOCATE ROOM MODAL */}
      {/* ------------------------------------------------------------- */}
      {showReallocateModal && selectedResident && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#F1F5F9] text-[#292D32] flex items-center justify-center font-bold">
                  <Home className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Transfer / Reallocate Room</h3>
                  <p className="text-xs text-slate-500">Change room or bed for {selectedResident.studentName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReallocateModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReallocateSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Hostel Block</label>
                <input
                  type="text"
                  required
                  list="warden-hostel-blocks"
                  placeholder="Enter or select block"
                  value={reallocateForm.blockName}
                  onChange={(e) => setReallocateForm({ ...reallocateForm, blockName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">New Room Number *</label>
                  <input
                    type="text"
                    required
                    value={reallocateForm.roomNo}
                    onChange={(e) => setReallocateForm({ ...reallocateForm, roomNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">New Bed Number</label>
                  <select
                    value={reallocateForm.bedNo}
                    onChange={(e) => setReallocateForm({ ...reallocateForm, bedNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Bed 1">Bed 1</option>
                    <option value="Bed 2">Bed 2</option>
                    <option value="Bed 3">Bed 3</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowReallocateModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Confirm Transfer
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 3: ADD NEW ROOM MODAL */}
      {/* ------------------------------------------------------------- */}
      {showRoomModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Home className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Add Room to Hostel</h3>
                  <p className="text-xs text-slate-500">Configure new room and bed capacity</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Hostel Block *</label>
                <input
                  type="text"
                  required
                  list="warden-hostel-blocks"
                  placeholder="Enter block name"
                  value={roomForm.blockName}
                  onChange={(e) => setRoomForm({ ...roomForm, blockName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Room 304"
                    value={roomForm.roomNo}
                    onChange={(e) => setRoomForm({ ...roomForm, roomNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Floor Level</label>
                  <input
                    type="text"
                    placeholder="3rd Floor"
                    value={roomForm.floor}
                    onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room Type</label>
                  <select
                    value={roomForm.roomType}
                    onChange={(e) => {
                      const t = e.target.value;
                      const cap = t === 'Single' ? 1 : t === 'Double' ? 2 : t === 'Triple' ? 3 : 4;
                      setRoomForm({ ...roomForm, roomType: t, capacity: cap });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Single">Single Sharing</option>
                    <option value="Double">Double Sharing</option>
                    <option value="Triple">Triple Sharing</option>
                    <option value="4-Sharing">4-Sharing</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bed Capacity</label>
                  <input
                    type="number"
                    min="1"
                    value={roomForm.capacity}
                    onChange={(e) => setRoomForm({ ...roomForm, capacity: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Amenities (comma separated)</label>
                <input
                  type="text"
                  value={roomForm.amenities}
                  onChange={(e) => setRoomForm({ ...roomForm, amenities: e.target.value })}
                  placeholder="Wi-Fi, Attached Bath, Study Table"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowRoomModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingRoom}
                  icon={<Plus className="w-4 h-4" />}
                >
                  {submittingRoom ? 'Saving...' : 'Add Room'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 4: ISSUE OUTPASS MODAL */}
      {/* ------------------------------------------------------------- */}
      {showOutpassModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                  <CalendarCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Issue Student Gate Pass</h3>
                  <p className="text-xs text-slate-500">Authorize day out, weekend leave, or emergency exit</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowOutpassModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOutpassSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Roll Number</label>
                  <input
                    type="text"
                    placeholder="Enter roll number (auto-fills student)"
                    value={outpassForm.studentRoll}
                    onChange={async (e) => {
                      const val = e.target.value;
                      setOutpassForm((f) => ({ ...f, studentRoll: val }));
                      const clean = val.trim().toLowerCase();
                      const resMatch = residents.find((r) => String(r.studentRoll || '').trim().toLowerCase() === clean);
                      if (resMatch) {
                        setOutpassForm((f) => ({
                          ...f,
                          studentRoll: val,
                          studentName: resMatch.studentName || f.studentName,
                          roomNo: [resMatch.blockName, resMatch.roomNo].filter(Boolean).join(' / ') || f.roomNo,
                          guardianContact: resMatch.guardianPhone || resMatch.studentPhone || f.guardianContact,
                        }));
                        return;
                      }
                      const matched = await lookupStudentByRoll(val, availableStudents);
                      if (matched) {
                        setOutpassForm((f) => ({
                          ...f,
                          studentRoll: val,
                          studentName: matched.name || f.studentName,
                          roomNo: [matched.hostelBlock, matched.hostelRoom].filter(Boolean).join(' / ') || f.roomNo,
                          guardianContact: matched.phone || f.guardianContact,
                        }));
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Resident student"
                    value={outpassForm.studentName}
                    onChange={(e) => setOutpassForm({ ...outpassForm, studentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Outpass Type</label>
                  <select
                    value={outpassForm.outpassType}
                    onChange={(e) => setOutpassForm({ ...outpassForm, outpassType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="DAY_OUT">Day Outpass</option>
                    <option value="NIGHT_OUT">Night Outpass</option>
                    <option value="HOME_VISIT">Weekend Home Visit</option>
                    <option value="EMERGENCY_LEAVE">Emergency Leave</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room & Block</label>
                  <input
                    type="text"
                    value={outpassForm.roomNo}
                    onChange={(e) => setOutpassForm({ ...outpassForm, roomNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Departure Date & Time</label>
                  <input
                    type="date"
                    required
                    value={outpassForm.departureDate}
                    onChange={(e) => setOutpassForm({ ...outpassForm, departureDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white mb-1"
                  />
                  <input
                    type="text"
                    value={outpassForm.departureTime}
                    onChange={(e) => setOutpassForm({ ...outpassForm, departureTime: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-[11px]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Expected Return Date & Time</label>
                  <input
                    type="date"
                    required
                    value={outpassForm.expectedReturnDate}
                    onChange={(e) => setOutpassForm({ ...outpassForm, expectedReturnDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white mb-1"
                  />
                  <input
                    type="text"
                    value={outpassForm.expectedReturnTime}
                    onChange={(e) => setOutpassForm({ ...outpassForm, expectedReturnTime: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-[11px]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Reason / Destination *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Visiting home for festival / Medical appointment"
                  value={outpassForm.reason}
                  onChange={(e) => setOutpassForm({ ...outpassForm, reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Parent / Guardian Contact</label>
                <input
                  type="text"
                  value={outpassForm.guardianContact}
                  onChange={(e) => setOutpassForm({ ...outpassForm, guardianContact: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowOutpassModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingOutpass}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submittingOutpass ? 'Issuing...' : 'Issue Gate Pass'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 5: LOG COMPLAINT MODAL */}
      {/* ------------------------------------------------------------- */}
      {showComplaintModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-800 flex items-center justify-center font-bold">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Log Facility Complaint</h3>
                  <p className="text-xs text-slate-500">Record a resident maintenance issue</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowComplaintModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateComplaintSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Resident Student Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Resident Name"
                    value={complaintForm.residentName}
                    onChange={(e) => setComplaintForm({ ...complaintForm, residentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Room 204"
                    value={complaintForm.roomNo}
                    onChange={(e) => setComplaintForm({ ...complaintForm, roomNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={complaintForm.category}
                    onChange={(e) => setComplaintForm({ ...complaintForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                  >
                    <option value="Electrical">Electrical</option>
                    <option value="Plumbing">Plumbing</option>
                    <option value="Carpentry">Carpentry / Furniture</option>
                    <option value="Wi-Fi">Wi-Fi / Internet</option>
                    <option value="Cleanliness">Cleanliness</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={complaintForm.priority}
                    onChange={(e) => setComplaintForm({ ...complaintForm, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent (Safety Risk)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Complaint Description *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Explain the issue (e.g. Geyser switch malfunctioning / Water leakage under basin)..."
                  value={complaintForm.description}
                  onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Assigned Maintenance Staff</label>
                <input
                  type="text"
                  value={complaintForm.assignedStaff}
                  onChange={(e) => setComplaintForm({ ...complaintForm, assignedStaff: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowComplaintModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingComplaint}
                  icon={<AlertTriangle className="w-4 h-4" />}
                >
                  {submittingComplaint ? 'Registering...' : 'Register Ticket'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 6: CHECK-IN VISITOR MODAL */}
      {/* ------------------------------------------------------------- */}
      {showVisitorModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Check-in Guest / Visitor</h3>
                  <p className="text-xs text-slate-500">Record gate security pass for external visitors</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowVisitorModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateVisitorSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Visitor Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Visitor Name"
                    value={visitorForm.visitorName}
                    onChange={(e) => setVisitorForm({ ...visitorForm, visitorName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mobile Phone *</label>
                  <input
                    type="text"
                    required
                    placeholder="+91 98765 00000"
                    value={visitorForm.visitorPhone}
                    onChange={(e) => setVisitorForm({ ...visitorForm, visitorPhone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ID Proof Type</label>
                  <select
                    value={visitorForm.idProofType}
                    onChange={(e) => setVisitorForm({ ...visitorForm, idProofType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Aadhaar Card">Aadhaar Card</option>
                    <option value="Voter ID">Voter ID</option>
                    <option value="Driving License">Driving License</option>
                    <option value="Passport">Passport</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Relationship to Student</label>
                  <select
                    value={visitorForm.relationship}
                    onChange={(e) => setVisitorForm({ ...visitorForm, relationship: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Brother">Brother</option>
                    <option value="Sister">Sister</option>
                    <option value="Local Guardian">Local Guardian</option>
                    <option value="Relative">Relative</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Resident Student Visited *</label>
                  <input
                    type="text"
                    required
                    placeholder="Student Name"
                    value={visitorForm.residentName}
                    onChange={(e) => setVisitorForm({ ...visitorForm, residentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room & Block</label>
                  <input
                    type="text"
                    placeholder="Room 204"
                    value={visitorForm.roomNo}
                    onChange={(e) => setVisitorForm({ ...visitorForm, roomNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Purpose of Visit</label>
                <input
                  type="text"
                  placeholder="Meeting ward / Delivering clothes & medicines"
                  value={visitorForm.purpose}
                  onChange={(e) => setVisitorForm({ ...visitorForm, purpose: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowVisitorModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingVisitor}
                  icon={<UserCheck className="w-4 h-4" />}
                >
                  {submittingVisitor ? 'Checking In...' : 'Confirm Check-in'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 7: EDIT MESS MENU MODAL */}
      {/* ------------------------------------------------------------- */}
      {showEditMessModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Utensils className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Edit {selectedMessDay} Menu</h3>
                  <p className="text-xs text-slate-500">Update meal items and dietary supplements</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEditMessModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMessDay} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Breakfast (07:30 AM - 09:00 AM)</label>
                <input
                  type="text"
                  required
                  value={messEditForm.breakfast}
                  onChange={(e) => setMessEditForm({ ...messEditForm, breakfast: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Lunch (12:30 PM - 02:30 PM)</label>
                <input
                  type="text"
                  required
                  value={messEditForm.lunch}
                  onChange={(e) => setMessEditForm({ ...messEditForm, lunch: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Evening Snacks (05:00 PM - 06:00 PM)</label>
                <input
                  type="text"
                  required
                  value={messEditForm.snacks}
                  onChange={(e) => setMessEditForm({ ...messEditForm, snacks: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Dinner (08:00 PM - 09:30 PM)</label>
                <input
                  type="text"
                  required
                  value={messEditForm.dinner}
                  onChange={(e) => setMessEditForm({ ...messEditForm, dinner: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Special Diet / Supplements</label>
                <input
                  type="text"
                  value={messEditForm.specialDiet}
                  onChange={(e) => setMessEditForm({ ...messEditForm, specialDiet: e.target.value })}
                  placeholder="Boiled eggs / Fruit bowl"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowEditMessModal(false)}>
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

      {/* ------------------------------------------------------------- */}
      {/* MODAL 8: POST ANNOUNCEMENT MODAL */}
      {/* ------------------------------------------------------------- */}
      {showAnnouncementModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Post Hostel Circular</h3>
                  <p className="text-xs text-slate-500">Broadcast notice to hostel residents</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAnnouncementModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAnnouncementSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Circular Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Night Curfew Revision for Festival Weekend"
                  value={announcementForm.title}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={announcementForm.category}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="General">General Notice</option>
                    <option value="Curfew & Rules">Curfew & Rules</option>
                    <option value="Maintenance Alert">Maintenance Alert</option>
                    <option value="Mess & Dining">Mess & Dining</option>
                    <option value="Room Inspection">Room Inspection</option>
                    <option value="Emergency">Emergency</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={announcementForm.priority}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High Priority</option>
                    <option value="URGENT">Urgent Alert</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Audience</label>
                <select
                  value={announcementForm.targetAudience}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, targetAudience: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="All Hostel Blocks">All Hostel Blocks</option>
                  {Array.from(new Set([...rooms.map((r: any) => r.blockName), ...residents.map((r: any) => r.blockName)].filter(Boolean))).map((block) => (
                    <option key={block} value={block}>{block} Only</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Notice Body *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Detailed circular instructions..."
                  value={announcementForm.content}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, content: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="pinNotice"
                  checked={announcementForm.isPinned}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, isPinned: e.target.checked })}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
                <label htmlFor="pinNotice" className="text-slate-700 font-bold">
                  Pin this circular to top of notice board
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAnnouncementModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingAnnouncement}
                  icon={<Send className="w-4 h-4" />}
                >
                  {submittingAnnouncement ? 'Broadcasting...' : 'Broadcast Notice'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 9: PRINTABLE OFFICIAL GATE PASS */}
      {/* ------------------------------------------------------------- */}
      {showPrintPassModal && selectedPass && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-black text-slate-900">Official Student Gate Pass</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintPassModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 space-y-4 text-xs font-mono">
              <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1">
                <h2 className="text-sm font-black text-slate-900 tracking-tight font-sans">
                  CAMPUS HOSTEL & RESIDENCY
                </h2>
                <p className="text-[10px] text-slate-500 font-sans">Official Security Gate Exit Clearance</p>
                <div className="inline-block mt-1 font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                  PASS #: {selectedPass.passNumber}
                </div>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student Name:</span>
                  <span className="font-bold text-slate-900">{selectedPass.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Roll Number:</span>
                  <span className="font-bold text-slate-800">{selectedPass.studentRoll}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Hostel & Room:</span>
                  <span className="font-semibold text-slate-800">
                    {selectedPass.blockName} - {selectedPass.roomNo}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Outpass Type:</span>
                  <span className="font-bold text-slate-900">{selectedPass.outpassType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Authorized Out:</span>
                  <span className="font-bold text-slate-900">
                    {selectedPass.departureDate} ({selectedPass.departureTime})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Return Deadline:</span>
                  <span className="font-black text-amber-700">
                    {selectedPass.expectedReturnDate} ({selectedPass.expectedReturnTime})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Guardian Phone:</span>
                  <span className="text-slate-700">{selectedPass.guardianContact}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Purpose:</span>
                  <span className="text-slate-700 truncate max-w-[180px]">{selectedPass.reason}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-dashed border-slate-300 flex justify-between items-end text-[10px] text-slate-400 font-sans">
                <span>Warden Seal: VERIFIED ✓</span>
                <span>Gate Officer Signature</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setShowPrintPassModal(false)}>
                Close
              </PillButton>
              <PillButton
                type="button"
                variant="green"
                size="sm"
                icon={<Printer className="w-4 h-4" />}
                onClick={() => window.print()}
              >
                Print Gate Pass
              </PillButton>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 10: PRINTABLE VISITOR PASS */}
      {/* ------------------------------------------------------------- */}
      {showPrintVisitorModal && selectedVisitor && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-purple-600" />
                <h3 className="text-base font-black text-slate-900">Campus Visitor Security Pass</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintVisitorModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 space-y-4 text-xs font-mono">
              <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1">
                <h2 className="text-sm font-black text-slate-900 tracking-tight font-sans">
                  CAMPUS VISITOR IDENTIFICATION
                </h2>
                <div className="inline-block mt-1 font-bold px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px]">
                  PASS: {selectedVisitor.visitorPass}
                </div>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Visitor:</span>
                  <span className="font-bold text-slate-900">{selectedVisitor.visitorName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Phone:</span>
                  <span className="text-slate-800">{selectedVisitor.visitorPhone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">ID Proof:</span>
                  <span className="font-semibold text-slate-800">{selectedVisitor.idProofType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Relation:</span>
                  <span className="text-slate-800">{selectedVisitor.relationship}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Resident Visited:</span>
                  <span className="font-bold text-slate-900">{selectedVisitor.residentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Room:</span>
                  <span className="text-slate-800">{selectedVisitor.roomNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Check-in:</span>
                  <span className="font-bold text-slate-900">
                    {selectedVisitor.checkInDate} ({selectedVisitor.checkInTime})
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-dashed border-slate-300 text-center text-[10px] text-slate-400 font-sans">
                Please wear badge prominently while inside residential premises.
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <PillButton type="button" variant="outline" size="sm" onClick={() => setShowPrintVisitorModal(false)}>
                Close
              </PillButton>
              <PillButton
                type="button"
                variant="green"
                size="sm"
                icon={<Printer className="w-4 h-4" />}
                onClick={() => window.print()}
              >
                Print Visitor Pass
              </PillButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

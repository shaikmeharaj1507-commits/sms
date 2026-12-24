import React, { useState, useEffect, useMemo } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Calendar,
  Clock,
  MapPin,
  Plus,
  Trash2,
  CheckCircle2,
  X,
  FileSpreadsheet,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Bell,
  Pencil
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const EVENT_CATEGORIES = ['Notice', 'Examination', 'Holiday', 'Meeting', 'Academic', 'Sports', 'Cultural', 'Administrative'];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const toDateKey = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const EventsCalendarPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = ['INSTITUTION_ADMIN', 'SUPER_ADMIN'].includes(
    String(user?.role || '').toUpperCase()
  );
  const todayKey = toDateKey(new Date());

  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);

  const [showModal, setShowModal] = useState(false);
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [newEvent, setNewEvent] = useState({
    title: '',
    description: '',
    category: 'Academic',
    startDate: todayKey,
    endDate: todayKey,
    targetAudience: 'ALL',
    location: 'Main Campus',
    isHoliday: false,
    organizer: 'Institution Administration',
  });

  const [newNotice, setNewNotice] = useState({
    title: '',
    content: '',
    audience: 'All Students & Faculty',
    priority: 'Normal' as 'Normal' | 'Important' | 'Urgent',
    date: todayKey,
  });

  const broadcastCalendarSync = () => {
    localStorage.setItem('eduos_notices_sync_ts', String(Date.now()));
    localStorage.setItem('eduos_events_sync_ts', String(Date.now()));
    window.dispatchEvent(new Event('eduos_notices_updated'));
    window.dispatchEvent(new Event('eduos_events_updated'));
  };

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const res = await API.get('/admin/events', {
        params: {
          category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
        },
      });
      setEvents(res.data?.data || []);
    } catch (err) {
      console.error('Error fetching calendar events:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
    const handleUpdated = () => fetchEvents();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'eduos_notices_sync_ts' || e.key === 'eduos_events_sync_ts') {
        fetchEvents();
      }
    };
    window.addEventListener('eduos_notices_updated', handleUpdated);
    window.addEventListener('eduos_events_updated', handleUpdated);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('eduos_notices_updated', handleUpdated);
      window.removeEventListener('eduos_events_updated', handleUpdated);
      window.removeEventListener('storage', handleStorage);
    };
  }, [categoryFilter]);

  const handleOpenEditEvent = (item: any) => {
    if (!isAdmin) return;
    setEditingEventId(item._id);
    setNewEvent({
      title: item.title || '',
      description: item.description || '',
      category: item.category && item.category !== 'Notice' ? item.category : 'Academic',
      startDate: item.startDate || selectedDate,
      endDate: item.endDate || item.startDate || selectedDate,
      targetAudience: item.targetAudience || 'ALL',
      location: item.location || 'Main Campus',
      isHoliday: Boolean(item.isHoliday),
      organizer: item.organizer || 'Institution Administration',
    });
    setShowModal(true);
  };

  const handleOpenEditNotice = (item: any) => {
    if (!isAdmin) return;
    setEditingNoticeId(item._id);
    setNewNotice({
      title: item.title || '',
      content: item.description || item.content || '',
      audience: item.targetAudience || item.audience || 'All Students & Faculty',
      priority: (item.priority || 'Normal') as 'Normal' | 'Important' | 'Urgent',
      date: item.startDate || item.date || selectedDate,
    });
    setShowNoticeModal(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    try {
      const res = editingEventId
        ? await API.put(`/admin/events/${editingEventId}`, newEvent)
        : await API.post('/admin/events', newEvent);
      if (res.data.success) {
        triggerToast(
          editingEventId
            ? `Event "${newEvent.title}" updated & synced across portals!`
            : `Event "${newEvent.title}" published & synced across portals!`
        );
        setShowModal(false);
        setEditingEventId(null);
        setSelectedDate(newEvent.startDate);
        setNewEvent({
          title: '',
          description: '',
          category: 'Academic',
          startDate: todayKey,
          endDate: todayKey,
          targetAudience: 'ALL',
          location: 'Main Campus',
          isHoliday: false,
          organizer: 'Institution Administration',
        });
        broadcastCalendarSync();
        fetchEvents();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save calendar event.');
    }
  };

  const handleSaveDatedNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    try {
      const res = editingNoticeId
        ? await API.put(`/notices/${editingNoticeId}`, newNotice)
        : await API.post('/notices', newNotice);
      if (res.data.success) {
        triggerToast(
          editingNoticeId
            ? `Circular "${newNotice.title}" updated on Notice Board & Calendar (${newNotice.date})!`
            : `Circular "${newNotice.title}" posted to Notice Board & Calendar (${newNotice.date})!`
        );
        setShowNoticeModal(false);
        setEditingNoticeId(null);
        setSelectedDate(newNotice.date);
        setNewNotice({
          title: '',
          content: '',
          audience: 'All Students & Faculty',
          priority: 'Normal',
          date: todayKey,
        });
        broadcastCalendarSync();
        fetchEvents();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save notice circular.');
    }
  };

  const handleDeleteItem = async (item: any) => {
    if (!isAdmin) return;
    const isNotice = item.sourceType === 'NOTICE' || item.category === 'Notice';
    if (!window.confirm(`Are you sure you want to remove "${item.title}"?`)) return;
    try {
      const endpoint = isNotice ? `/notices/${item._id}` : `/admin/events/${item._id}`;
      const res = await API.delete(endpoint);
      if (res.data.success) {
        triggerToast(isNotice ? 'Circular removed from Notice Board & Calendar.' : 'Event removed from academic calendar.');
        broadcastCalendarSync();
        fetchEvents();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete calendar item.');
    }
  };

  const exportCalendarCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Type,Title,Category,Start Date,End Date,Audience,Location,Holiday\n' +
      events
        .map(
          (e) =>
            `"${e.sourceType || 'EVENT'}","${e.title}","${e.category}","${e.startDate}","${e.endDate}","${e.targetAudience}","${e.location}","${e.isHoliday ? 'Yes' : 'No'}"`
        )
        .join('\n');
    const encoded = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encoded);
    link.setAttribute('download', 'Academic_Year_Calendar.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast('Calendar exported successfully!');
  };

  // Calendar grid dates for currentMonth
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ dateKey: string; day: number; inMonth: boolean }> = [];

    // Leading previous month days
    const prevMonthLastDate = new Date(year, month, 0).getDate();
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthLastDate - i);
      cells.push({ dateKey: toDateKey(d), day: d.getDate(), inMonth: false });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(year, month, d);
      cells.push({ dateKey: toDateKey(dateObj), day: d, inMonth: true });
    }

    // Trailing next month days to fill complete rows of 7
    while (cells.length % 7 !== 0) {
      const nextDayIndex = cells.length - (firstDayIndex + daysInMonth) + 1;
      const d = new Date(year, month + 1, nextDayIndex);
      cells.push({ dateKey: toDateKey(d), day: d.getDate(), inMonth: false });
    }

    return cells;
  }, [currentMonth]);

  const getItemsForDate = (dateKey: string) =>
    events.filter((ev) => {
      const start = ev.startDate;
      const end = ev.endDate || ev.startDate;
      if (!start) return false;
      return dateKey >= start && dateKey <= end;
    });

  const selectedDateItems = useMemo(() => getItemsForDate(selectedDate), [events, selectedDate]);

  const noticeCount = events.filter((e) => e.sourceType === 'NOTICE' || e.category === 'Notice').length;
  const holidayCount = events.filter((e) => e.isHoliday || e.category === 'Holiday').length;
  const examCount = events.filter((e) => e.category === 'Examination').length;

  return (
    <div className="space-y-6 pb-8">
      {/* Toast Alert */}
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white text-xs font-bold rounded-2xl shadow-2xl border border-emerald-500/50">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Events & Academic Calendar</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Real-time interactive institutional calendar synchronized with Notice Board circulars, exams & holidays
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PillButton variant="outline" size="sm" icon={<FileSpreadsheet className="w-4 h-4" />} onClick={exportCalendarCSV}>
            Export CSV
          </PillButton>
          {isAdmin && (
            <>
              <PillButton
                variant="outline"
                size="sm"
                icon={<Bell className="w-4 h-4 text-[#078653]" />}
                onClick={() => {
                  setEditingNoticeId(null);
                  setNewNotice({
                    title: '',
                    content: '',
                    audience: 'All Students & Faculty',
                    priority: 'Normal',
                    date: selectedDate,
                  });
                  setShowNoticeModal(true);
                }}
              >
                Post Notice on Date
              </PillButton>
              <PillButton
                variant="green"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => {
                  setEditingEventId(null);
                  setNewEvent({
                    title: '',
                    description: '',
                    category: 'Academic',
                    startDate: selectedDate,
                    endDate: selectedDate,
                    targetAudience: 'ALL',
                    location: 'Main Campus',
                    isHoliday: false,
                    organizer: 'Institution Administration',
                  });
                  setShowModal(true);
                }}
              >
                Publish Event / Holiday
              </PillButton>
            </>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Calendar Entries</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{events.length}</h3>
              <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 inline-block">Events + Dated Circulars</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <Calendar className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Notice Board Circulars</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{noticeCount}</h3>
              <span className="text-[11px] font-semibold text-[#078653] mt-0.5 inline-block">Synced on Dates</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] flex items-center justify-center text-[#078653]">
              <Bell className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Examinations</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{examCount}</h3>
              <span className="text-[11px] font-semibold text-[#292D32] mt-0.5 inline-block">Assessment Windows</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#F1F5F9] flex items-center justify-center text-[#292D32]">
              <Clock className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Official Holidays</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{holidayCount}</h3>
              <span className="text-[11px] font-semibold text-amber-600 mt-0.5 inline-block">Gazetted Campus Recesses</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600">
              <CalendarCheck className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>
      </div>

      {/* Real-Time Interactive Monthly Calendar + Selected Date Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ElevatedCard hoverable={false} className="lg:col-span-2 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-black text-slate-900">
                {MONTH_NAMES[currentMonth.getMonth()]} {currentMonth.getFullYear()}
              </h2>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDate(todayKey);
                }}
                className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
              >
                Today
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))}
                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                title="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))}
                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                title="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 mt-4 text-center text-[11px] font-black text-slate-400 uppercase">
            {WEEK_DAYS.map((wd) => (
              <div key={wd} className="py-1.5">{wd}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 mt-1">
            {calendarDays.map((cell) => {
              const dayItems = getItemsForDate(cell.dateKey);
              const isSelected = selectedDate === cell.dateKey;
              const isToday = todayKey === cell.dateKey;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateKey)}
                  className={`min-h-[78px] p-1.5 rounded-2xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-50/70 border-emerald-500 ring-2 ring-emerald-200'
                      : cell.inMonth
                      ? 'bg-white border-slate-100 hover:border-slate-300'
                      : 'bg-slate-50/50 border-slate-100 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                        isToday
                          ? 'bg-emerald-600 text-white'
                          : cell.inMonth
                          ? 'text-slate-800'
                          : 'text-slate-400'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {dayItems.length > 0 && (
                      <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700">
                        {dayItems.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5 mt-1 w-full overflow-hidden">
                    {dayItems.slice(0, 2).map((ev) => (
                      <div
                        key={ev._id}
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md truncate ${
                          ev.sourceType === 'NOTICE' || ev.category === 'Notice'
                            ? 'bg-[#D1FAE5] text-[#292D32]'
                            : ev.isHoliday || ev.category === 'Holiday'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {dayItems.length > 2 && (
                      <div className="text-[9px] font-bold text-slate-400 px-1">+{dayItems.length - 2} more</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </ElevatedCard>

        {/* Selected Date Agenda & Quick Create */}
        <ElevatedCard
          hoverable={false}
          title={`Agenda: ${selectedDate}`}
          subtitle="Events and Notice Board circulars scheduled for selected date"
        >
          <div className="space-y-3 mt-2">
            {isAdmin && (
              <div className="flex items-center gap-2">
                <PillButton
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  icon={<Bell className="w-3.5 h-3.5 text-[#078653]" />}
                  onClick={() => {
                    setEditingNoticeId(null);
                    setNewNotice({
                      title: '',
                      content: '',
                      audience: 'All Students & Faculty',
                      priority: 'Normal',
                      date: selectedDate,
                    });
                    setShowNoticeModal(true);
                  }}
                >
                  Add Notice
                </PillButton>
                <PillButton
                  variant="green"
                  size="sm"
                  className="flex-1"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setEditingEventId(null);
                    setNewEvent({
                      title: '',
                      description: '',
                      category: 'Academic',
                      startDate: selectedDate,
                      endDate: selectedDate,
                      targetAudience: 'ALL',
                      location: 'Main Campus',
                      isHoliday: false,
                      organizer: 'Institution Administration',
                    });
                    setShowModal(true);
                  }}
                >
                  Add Event
                </PillButton>
              </div>
            )}

            {selectedDateItems.length === 0 ? (
              <div className="py-10 text-center space-y-2 text-slate-400">
                <Calendar className="w-8 h-8 mx-auto text-slate-300" />
                <p className="text-xs font-semibold text-slate-600">No events or circulars on {selectedDate}.</p>
                {isAdmin && (
                  <p className="text-[11px]">Click &quot;Add Notice&quot; or &quot;Add Event&quot; above to schedule for this date.</p>
                )}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {selectedDateItems.map((item) => {
                  const isNotice = item.sourceType === 'NOTICE' || item.category === 'Notice';
                  return (
                    <div
                      key={item._id}
                      className={`p-3 rounded-2xl border text-xs space-y-1.5 ${
                        isNotice
                          ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                          : item.isHoliday || item.category === 'Holiday'
                          ? 'bg-amber-50/70 border-amber-200'
                          : 'bg-emerald-50/70 border-emerald-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Badge
                            variant={
                              isNotice
                                ? 'blue'
                                : item.isHoliday || item.category === 'Holiday'
                                ? 'amber'
                                : 'green'
                            }
                          >
                            {item.category}
                          </Badge>
                          <h4 className="font-black text-slate-900 mt-1">{item.title}</h4>
                        </div>
                        {isAdmin && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => (isNotice ? handleOpenEditNotice(item) : handleOpenEditEvent(item))}
                              className="p-1 text-slate-400 hover:text-emerald-700 rounded cursor-pointer"
                              title={isNotice ? 'Edit Notice' : 'Edit Event'}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                              title="Remove"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-[11px] text-slate-600 whitespace-pre-line">{item.description}</p>
                      )}
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 pt-1">
                        <span>{item.targetAudience}</span>
                        <span>{item.location}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </ElevatedCard>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-1">
        <button
          onClick={() => setCategoryFilter('ALL')}
          className={`pb-3 px-4 text-xs font-black transition-all border-b-2 whitespace-nowrap cursor-pointer ${
            categoryFilter === 'ALL'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          All Items ({events.length})
        </button>
        {EVENT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`pb-3 px-4 text-xs font-black transition-all border-b-2 whitespace-nowrap cursor-pointer ${
              categoryFilter === cat
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Events & Dated Notices Roster */}
      <ElevatedCard title="Academic Schedule, Notices & Events Roster" subtitle="Published calendar items and dated circulars accessible across all portals">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="text-center py-10 text-xs text-slate-500">Loading academic calendar...</div>
          ) : events.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500">No events or circulars found in this category.</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50">
                  <th className="py-3 px-4 rounded-l-xl">Title</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Dates</th>
                  <th className="py-3 px-4">Target Audience</th>
                  <th className={`py-3 px-4 ${!isAdmin ? 'rounded-r-xl' : ''}`}>Location / Source</th>
                  {isAdmin && <th className="py-3 px-4 text-right rounded-r-xl">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {events.map((item) => {
                  const isNotice = item.sourceType === 'NOTICE' || item.category === 'Notice';
                  return (
                    <tr key={item._id} className="hover:bg-slate-50/80 transition-all">
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {item.title}
                        {item.description && (
                          <span className="block text-[11px] font-normal text-slate-500 mt-0.5 line-clamp-2">{item.description}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge
                          variant={
                            item.isHoliday || item.category === 'Holiday'
                              ? 'amber'
                              : isNotice || item.category === 'Examination'
                              ? 'blue'
                              : 'green'
                          }
                        >
                          {item.category}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700">
                        {item.startDate}
                        {item.endDate && item.endDate !== item.startDate ? ` to ${item.endDate}` : ''}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-700">
                          {item.targetAudience}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          {item.sourceType === 'NOTICE' ? <Bell className="w-3.5 h-3.5 text-[#078653]" /> : <MapPin className="w-3.5 h-3.5 text-slate-400" />}
                          {item.location}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => (isNotice ? handleOpenEditNotice(item) : handleOpenEditEvent(item))}
                              className="p-1.5 text-slate-400 hover:text-emerald-700 rounded-lg hover:bg-emerald-50 transition-colors cursor-pointer"
                              title={isNotice ? 'Edit Notice' : 'Edit Event'}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                              title="Delete Item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </ElevatedCard>

      {/* Modal 1: Publish / Edit Event */}
      {isAdmin && showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                {editingEventId ? 'Edit Calendar Event / Holiday' : 'Publish Calendar Event / Holiday'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setEditingEventId(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEvent} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Event Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Annual Sports & Athletic Meet 2026"
                  value={newEvent.title}
                  onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Description / Notes</label>
                <textarea
                  rows={2}
                  placeholder="Details regarding schedule, dress code, instructions..."
                  value={newEvent.description}
                  onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={newEvent.category}
                    onChange={(e) => setNewEvent({ ...newEvent, category: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    {EVENT_CATEGORIES.filter((c) => c !== 'Notice').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Audience</label>
                  <select
                    value={newEvent.targetAudience}
                    onChange={(e) => setNewEvent({ ...newEvent, targetAudience: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="ALL">All (Campus Wide)</option>
                    <option value="STUDENTS">Students Only</option>
                    <option value="PARENTS">Parents Only</option>
                    <option value="TEACHERS">Faculty / Staff Only</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={newEvent.startDate}
                    onChange={(e) => setNewEvent({ ...newEvent, startDate: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    required
                    value={newEvent.endDate}
                    onChange={(e) => setNewEvent({ ...newEvent, endDate: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Campus Location</label>
                <input
                  type="text"
                  placeholder="e.g. Sports Complex / Main Auditorium"
                  value={newEvent.location}
                  onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl">
                <input
                  type="checkbox"
                  id="holidayToggle"
                  checked={newEvent.isHoliday}
                  onChange={(e) => setNewEvent({ ...newEvent, isHoliday: e.target.checked })}
                  className="w-4 h-4 text-emerald-600 rounded"
                />
                <label htmlFor="holidayToggle" className="font-bold text-slate-800 cursor-pointer">
                  Mark as Institutional Holiday (Classes Suspended)
                </label>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <PillButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowModal(false);
                    setEditingEventId(null);
                  }}
                >
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  {editingEventId ? 'Save Changes' : 'Publish to Calendar'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Post / Edit Notice synced to both Notice Board & Calendar */}
      {isAdmin && showNoticeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                {editingNoticeId ? 'Edit Dated Notice Circular' : 'Post Dated Notice Circular'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowNoticeModal(false);
                  setEditingNoticeId(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveDatedNotice} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Circular Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Science Exhibition Circular"
                  value={newNotice.title}
                  onChange={(e) => setNewNotice({ ...newNotice, title: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Scheduled Date *</label>
                  <input
                    type="date"
                    required
                    value={newNotice.date}
                    onChange={(e) => setNewNotice({ ...newNotice, date: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={newNotice.priority}
                    onChange={(e) => setNewNotice({ ...newNotice, priority: e.target.value as any })}
                    className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Important">Important</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Audience</label>
                <select
                  value={newNotice.audience}
                  onChange={(e) => setNewNotice({ ...newNotice, audience: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  <option value="All Students & Faculty">All Students & Faculty</option>
                  <option value="Students & Parents">Students & Parents</option>
                  <option value="Teachers Only">Teachers Only</option>
                  <option value="All Institution">All Institution</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Notice Details *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Appears on both Notice Board and Calendar on this date..."
                  value={newNotice.content}
                  onChange={(e) => setNewNotice({ ...newNotice, content: e.target.value })}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <PillButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowNoticeModal(false);
                    setEditingNoticeId(null);
                  }}
                >
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  {editingNoticeId ? 'Save Notice Changes' : 'Publish Notice'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

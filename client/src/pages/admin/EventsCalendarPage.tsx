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
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Bell
} from 'lucide-react';
import API from '../../services/api';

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
    const handleNoticesUpdated = () => fetchEvents();
    window.addEventListener('eduos_notices_updated', handleNoticesUpdated);
    return () => {
      window.removeEventListener('eduos_notices_updated', handleNoticesUpdated);
    };
  }, [categoryFilter]);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/admin/events', newEvent);
      if (res.data.success) {
        triggerToast(`Event "${newEvent.title}" published to academic calendar!`);
        setShowModal(false);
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
        fetchEvents();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to publish event.');
    }
  };

  const handleCreateDatedNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/notices', newNotice);
      if (res.data.success) {
        triggerToast(`Circular "${newNotice.title}" posted to both Notice Board & Calendar (${newNotice.date})!`);
        setShowNoticeModal(false);
        setSelectedDate(newNotice.date);
        setNewNotice({
          title: '',
          content: '',
          audience: 'All Students & Faculty',
          priority: 'Normal',
          date: todayKey,
        });
        window.dispatchEvent(new Event('eduos_notices_updated'));
        fetchEvents();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to post notice circular.');
    }
  };

  const handleDeleteItem = async (item: any) => {
    const isNotice = item.sourceType === 'NOTICE' || item.category === 'Notice';
    if (!window.confirm(`Are you sure you want to remove "${item.title}"?`)) return;
    try {
      const endpoint = isNotice ? `/notices/${item._id}` : `/admin/events/${item._id}`;
      const res = await API.delete(endpoint);
      if (res.data.success) {
        triggerToast(isNotice ? 'Circular removed from Notice Board & Calendar.' : 'Event removed from academic calendar.');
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
          <PillButton
            variant="outline"
            size="sm"
            icon={<Bell className="w-4 h-4 text-blue-600" />}
            onClick={() => {
              setNewNotice((prev) => ({ ...prev, date: selectedDate }));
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
              setNewEvent((prev) => ({ ...prev, startDate: selectedDate, endDate: selectedDate }));
              setShowModal(true);
            }}
          >
            Publish Event / Holiday
          </PillButton>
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
              <span className="text-[11px] font-semibold text-blue-600 mt-0.5 inline-block">Synced on Dates</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600">
              <Bell className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Examinations</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{examCount}</h3>
              <span className="text-[11px] font-semibold text-indigo-600 mt-0.5 inline-block">Assessment Windows</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600">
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
              <Sparkles className="w-6 h-6" />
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
                            ? 'bg-blue-100 text-blue-800'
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
            <div className="flex items-center gap-2">
              <PillButton
                variant="outline"
                size="sm"
                className="flex-1"
                icon={<Bell className="w-3.5 h-3.5 text-blue-600" />}
                onClick={() => {
                  setNewNotice((prev) => ({ ...prev, date: selectedDate }));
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
                  setNewEvent((prev) => ({ ...prev, startDate: selectedDate, endDate: selectedDate }));
                  setShowModal(true);
                }}
              >
                Add Event
              </PillButton>
            </div>

            {selectedDateItems.length === 0 ? (
              <div className="py-10 text-center space-y-2 text-slate-400">
                <Calendar className="w-8 h-8 mx-auto text-slate-300" />
                <p className="text-xs font-semibold text-slate-600">No events or circulars on {selectedDate}.</p>
                <p className="text-[11px]">Click &quot;Add Notice&quot; or &quot;Add Event&quot; above to schedule for this date.</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {selectedDateItems.map((item) => (
                  <div
                    key={item._id}
                    className={`p-3 rounded-2xl border text-xs space-y-1.5 ${
                      item.sourceType === 'NOTICE' || item.category === 'Notice'
                        ? 'bg-blue-50/70 border-blue-200'
                        : item.isHoliday || item.category === 'Holiday'
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-emerald-50/70 border-emerald-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Badge
                          variant={
                            item.sourceType === 'NOTICE' || item.category === 'Notice'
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
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {item.description && (
                      <p className="text-[11px] text-slate-600 whitespace-pre-line">{item.description}</p>
                    )}
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 pt-1">
                      <span>{item.targetAudience}</span>
                      <span>{item.location}</span>
                    </div>
                  </div>
                ))}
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
                  <th className="py-3 px-4">Location / Source</th>
                  <th className="py-3 px-4 text-right rounded-r-xl">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {events.map((item) => (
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
                            : item.sourceType === 'NOTICE' || item.category === 'Notice' || item.category === 'Examination'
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
                        {item.sourceType === 'NOTICE' ? <Bell className="w-3.5 h-3.5 text-blue-500" /> : <MapPin className="w-3.5 h-3.5 text-slate-400" />}
                        {item.location}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                        title="Delete Item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </ElevatedCard>

      {/* Modal 1: Publish Event */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Publish Calendar Event / Holiday</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateEvent} className="space-y-4 mt-4 text-xs">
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
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Publish to Calendar
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Post Notice synced to both Notice Board & Calendar */}
      {showNoticeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Post Dated Notice Circular</h3>
              <button type="button" onClick={() => setShowNoticeModal(false)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateDatedNotice} className="space-y-4 mt-4 text-xs">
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
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowNoticeModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm">
                  Publish Notice
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

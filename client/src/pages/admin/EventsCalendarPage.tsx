import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Plus,
  Trash2,
  CheckCircle2,
  X,
  FileSpreadsheet,
  Sparkles
} from 'lucide-react';
import API from '../../services/api';

const EVENT_CATEGORIES = ['Examination', 'Holiday', 'Meeting', 'Academic', 'Sports', 'Cultural', 'Administrative'];

export const EventsCalendarPage: React.FC = () => {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [newEvent, setNewEvent] = useState({
    title: '',
    description: '',
    category: 'Academic',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    targetAudience: 'ALL',
    location: 'Main Campus',
    isHoliday: false,
    organizer: 'Institution Administration',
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
  }, [categoryFilter]);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/admin/events', newEvent);
      if (res.data.success) {
        triggerToast(`Event "${newEvent.title}" published to academic calendar!`);
        setShowModal(false);
        setNewEvent({
          title: '',
          description: '',
          category: 'Academic',
          startDate: new Date().toISOString().split('T')[0],
          endDate: new Date().toISOString().split('T')[0],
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

  const handleDeleteEvent = async (id: string, title: string) => {
    if (!window.confirm(`Are you sure you want to remove "${title}" from the calendar?`)) return;
    try {
      const res = await API.delete(`/admin/events/${id}`);
      if (res.data.success) {
        triggerToast('Event removed from academic calendar.');
        fetchEvents();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete event.');
    }
  };

  const exportCalendarCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Title,Category,Start Date,End Date,Audience,Location,Holiday\n' +
      events.map((e) => `"${e.title}","${e.category}","${e.startDate}","${e.endDate}","${e.targetAudience}","${e.location}","${e.isHoliday ? 'Yes' : 'No'}"`).join('\n');
    const encoded = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encoded);
    link.setAttribute('download', 'Academic_Year_Calendar.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast('Calendar exported successfully!');
  };

  const holidayCount = events.filter((e) => e.isHoliday || e.category === 'Holiday').length;
  const examCount = events.filter((e) => e.category === 'Examination').length;
  const meetingCount = events.filter((e) => e.category === 'Meeting').length;

  return (
    <div className="space-y-6">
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
            Institutional master schedule, examinations, gazetted holidays, and PTM conferences
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PillButton variant="outline" size="sm" icon={<FileSpreadsheet className="w-4 h-4" />} onClick={exportCalendarCSV}>
            Export Calendar
          </PillButton>
          <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowModal(true)}>
            Publish Event / Holiday
          </PillButton>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Scheduled Events</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{events.length}</h3>
              <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 inline-block">Active on Calendar</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <Calendar className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Examinations</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{examCount}</h3>
              <span className="text-[11px] font-semibold text-blue-600 mt-0.5 inline-block">Assessment Windows</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600">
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

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">PTM Conferences</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{meetingCount}</h3>
              <span className="text-[11px] font-semibold text-indigo-600 mt-0.5 inline-block">Parent & Staff Sessions</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600">
              <Users className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto pb-1">
        <button
          onClick={() => setCategoryFilter('ALL')}
          className={`pb-3 px-4 text-xs font-black transition-all border-b-2 whitespace-nowrap ${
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
            className={`pb-3 px-4 text-xs font-black transition-all border-b-2 whitespace-nowrap ${
              categoryFilter === cat
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Events Roster */}
      <ElevatedCard title="Academic Schedule & Events Roster" subtitle="Published calendar items accessible across all portals">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="text-center py-10 text-xs text-slate-500">Loading academic calendar...</div>
          ) : events.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500">No events found in this category.</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50">
                  <th className="py-3 px-4 rounded-l-xl">Event Title</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Dates</th>
                  <th className="py-3 px-4">Target Audience</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4 text-right rounded-r-xl">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {events.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/80 transition-all">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {item.title}
                      {item.description && (
                        <span className="block text-[11px] font-normal text-slate-500 mt-0.5">{item.description}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          item.isHoliday || item.category === 'Holiday'
                            ? 'amber'
                            : item.category === 'Examination'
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
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {item.location}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleDeleteEvent(item._id, item.title)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                        title="Delete Event"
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

      {/* Modal: Publish Event */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Publish Calendar Event / Holiday</h3>
              <button onClick={() => setShowModal(false)} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full">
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
                    {EVENT_CATEGORIES.map((c) => (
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
    </div>
  );
};

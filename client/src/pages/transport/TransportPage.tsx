import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Bus,
  MapPin,
  Phone,
  Clock,
  Users,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Home,
  Plus,
  Trash2,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';

export const TransportPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isStudentOrParent = user?.role === 'STUDENT' || user?.role === 'PARENT';
  const isParent = user?.role === 'PARENT';
  const canManage = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user?.role || '');

  const [student, setStudent] = useState<any>(null);
  const [routes, setRoutes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAddRoute, setShowAddRoute] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [routeForm, setRouteForm] = useState({
    routeName: '',
    vehicleNo: '',
    driver: '',
    phone: '',
    morningPickup: '07:30 AM',
    eveningDrop: '03:45 PM',
    stops: '',
    capacity: 40,
  });

  const fetchTransportData = async () => {
    setLoading(true);
    try {
      const promises: any[] = [API.get('/transport/routes')];
      if (isStudentOrParent) {
        promises.push(API.get('/students/me'));
      }
      const results = await Promise.allSettled(promises);
      if (results[0].status === 'fulfilled') {
        setRoutes(results[0].value.data?.data || results[0].value.data?.routes || []);
      }
      if (isStudentOrParent && results[1] && results[1].status === 'fulfilled') {
        setStudent(results[1].value.data?.student || null);
      }
    } catch (err) {
      console.error('Error fetching transport data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransportData();
  }, [isStudentOrParent]);

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await API.post('/transport/routes', routeForm);
      setRouteForm({
        routeName: '',
        vehicleNo: '',
        driver: '',
        phone: '',
        morningPickup: '07:30 AM',
        eveningDrop: '03:45 PM',
        stops: '',
        capacity: 40,
      });
      setShowAddRoute(false);
      fetchTransportData();
    } catch (err) {
      console.error('Error creating route:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRoute = async (id: string) => {
    if (!window.confirm('Delete this bus route from fleet?')) return;
    try {
      await API.delete(`/transport/routes/${id}`);
      fetchTransportData();
    } catch (err) {
      console.error('Failed to delete route:', err);
    }
  };

  // Find student's matched route dynamically from DB routes (only their assigned route)
  const studentRouteName = student?.busRoute || '';
  const matchedRoute = studentRouteName
    ? routes.find(
        (r) =>
          r.routeName.toLowerCase().includes(studentRouteName.toLowerCase()) ||
          studentRouteName.toLowerCase().includes(r.routeName.toLowerCase())
      ) || null
    : null;

  const studentStop = student?.busStop || student?.address || 'Not assigned';
  const commuters = matchedRoute?.commuters || [];
  const totalCommuters = matchedRoute?.allocatedStudents || commuters.length;
  const neighborhoodCommutersCount = student?.address
    ? commuters.filter((c: any) =>
        (c.busStop || c.address || '').toLowerCase().includes(student.address.toLowerCase().split(' ')[0])
      ).length
    : commuters.length;

  if (loading) {
    return (
      <div className="py-24 text-center space-y-3">
        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs font-bold text-slate-500">Loading transport & commute schedule...</p>
      </div>
    );
  }

  // If unapproved parent or unlinked parent, show pending approval notice
  if (isParent && !student) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Institutional Transport &amp; Bus Routes</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">Bus routes, driver assignments, and student transport allocations</p>
        </div>
        <ElevatedCard className="p-8 text-center space-y-2 border border-amber-200 bg-amber-50/40">
          <h3 className="text-base font-black text-slate-900">Awaiting Administrator Approval</h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Child bus transport details will unlock automatically once Administration approves and links your parent account to your child.
          </p>
        </ElevatedCard>
      </div>
    );
  }

  if (isStudentOrParent && student && student.studentType !== 'Day Scholar' && student.studentType !== 'Hostel') {
    return (
      <div className="mx-auto max-w-2xl py-10">
        <ElevatedCard className="border border-amber-200 bg-amber-50/60 p-8 text-center space-y-3">
          <Bus className="mx-auto h-9 w-9 text-amber-700" />
          <h1 className="text-xl font-black text-slate-900">Residential type not recorded</h1>
          <p className="text-sm text-slate-600">Your institution has not assigned a day scholar or hostel status yet. Transport access will appear after the enrollment record is updated.</p>
        </ElevatedCard>
      </div>
    );
  }

  // If student is Hostel, inform them that transport is tailored for Day Scholars
  if (isStudentOrParent && student?.studentType === 'Hostel') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Institutional Transport & Bus Routes</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">Bus routes, driver assignments, and student transport allocations</p>
        </div>

        <ElevatedCard className="p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-3xl bg-purple-100 text-purple-700 flex items-center justify-center mx-auto">
            <Home className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-black text-slate-900">Enrolled as Campus Hostel Resident</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
              {isParent ? "Your child's profile" : 'Your profile'} is registered as residing on campus in{' '}
              <strong>{student.hostelBlock || 'Campus Hostel'}</strong> {student.hostelRoom ? `(${student.hostelRoom})` : ''}.
              Institutional bus transport is provided exclusively for Day Scholars commuting from home.
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center gap-3">
            <PillButton variant="outline" size="sm" onClick={() => navigate('/hostel/buildings')}>
              View Hostel Details →
            </PillButton>
            <PillButton variant="green" size="sm" onClick={() => navigate(isParent ? '/dashboard/parent' : '/dashboard/student')}>
              Update in Profile
            </PillButton>
          </div>
        </ElevatedCard>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Institutional Transport & Bus Routes</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <Sparkles className="w-3 h-3 text-emerald-600" /> Live Fleet Registry
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {isParent
              ? `Daily commute schedule, bus vehicle, and neighborhood passenger counts for your child: ${student?.name || 'Student'}`
              : isStudentOrParent
              ? `Daily commute schedule, bus vehicle, and neighborhood passenger counts for ${student?.name || 'Student'}`
              : 'Institutional transport fleet, driver management, and student commute allocations'}
          </p>
        </div>

        {canManage && (
          <div className="flex items-center gap-2">
            <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowAddRoute(true)}>
              Add Bus Route
            </PillButton>
          </div>
        )}
      </div>

      {/* Day Scholar Specific Allocated Bus & Route Commuter Summary */}
      {isStudentOrParent && (
        <div className="space-y-6">
          <ElevatedCard
            title={isParent ? "Your Child's Allocated Bus Route & Daily Commute Details" : "Your Allocated Bus Route & Daily Commute Details"}
            subtitle="Verified daily bus allocation, designated pickup point, and address commute statistics"
            className="border-2 border-emerald-500/20"
          >
            {!matchedRoute ? (
              <div className="py-10 text-center space-y-2 text-slate-500">
                <Bus className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-700">No bus route allocated yet.</p>
                <p className="text-[11px] text-slate-400">
                  {student?.busRoute
                    ? `Assigned route "${student.busRoute}" details will show once configured in Transport Management.`
                    : 'Your assigned bus route and driver contact will appear here once configured by administration.'}
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Highlighted Banner Bar */}
                <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-900 via-slate-900 to-emerald-950 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-md">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-400 to-emerald-400 text-slate-950 flex items-center justify-center font-black shadow-md shrink-0">
                      <Bus className="w-7 h-7" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/30 text-emerald-300 border border-emerald-400/30">
                          Allocated Commute Route
                        </span>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300">
                          Day Scholar
                        </span>
                      </div>
                      <h3 className="text-base font-black text-white mt-1">{matchedRoute.routeName}</h3>
                      <p className="text-xs text-slate-300 mt-0.5 flex items-center gap-2">
                        <span>Vehicle: <strong>{matchedRoute.vehicleNo}</strong></span>
                        <span>•</span>
                        <span>Driver: <strong>{matchedRoute.driver}</strong> ({matchedRoute.phone})</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 block">Commuter Status</span>
                      <span className="text-xs font-black text-white flex items-center gap-1.5 justify-end mt-0.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                        Active Allocation
                      </span>
                    </div>
                  </div>
                </div>

                {/* Key Commute KPI Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-4 bg-emerald-50/80 rounded-2xl border border-emerald-200">
                    <span className="text-[10px] font-black uppercase text-emerald-800 tracking-wider block">
                      Route Commuter Count
                    </span>
                    <p className="text-2xl font-black text-emerald-950 mt-1">
                      {totalCommuters} Students
                    </p>
                    <span className="text-[11px] font-semibold text-emerald-700 mt-0.5 block flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> Enrolled on this route
                    </span>
                  </div>

                  <div className="p-4 bg-amber-50/80 rounded-2xl border border-amber-200">
                    <span className="text-[10px] font-black uppercase text-amber-800 tracking-wider block">
                      Near Your Address
                    </span>
                    <p className="text-2xl font-black text-amber-950 mt-1">
                      {neighborhoodCommutersCount} Students
                    </p>
                    <span className="text-[11px] font-semibold text-amber-700 mt-0.5 block flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> Boarding near address
                    </span>
                  </div>

                  <div className="p-4 bg-[#ECFDF5] rounded-2xl border border-[#A7F3D0]">
                    <span className="text-[10px] font-black uppercase text-[#292D32] tracking-wider block">
                      Morning Pickup Time
                    </span>
                    <p className="text-2xl font-black text-[#292D32] mt-1">
                      {matchedRoute.morningPickup}
                    </p>
                    <span className="text-[11px] font-semibold text-[#078653] mt-0.5 block flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> Arrive 5 mins prior
                    </span>
                  </div>

                  <div className="p-4 bg-purple-50/80 rounded-2xl border border-purple-200">
                    <span className="text-[10px] font-black uppercase text-purple-800 tracking-wider block">
                      Evening Drop Off
                    </span>
                    <p className="text-2xl font-black text-purple-950 mt-1">
                      {matchedRoute.eveningDrop}
                    </p>
                    <span className="text-[11px] font-semibold text-purple-700 mt-0.5 block flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Escorted campus drop
                    </span>
                  </div>
                </div>

                {/* Designated Address & Pickup Stop Info */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/60 pb-2">
                    <div>
                      <h4 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-emerald-600" />
                        Designated Boarding Address & Neighborhood Stop
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Registered Address: <strong>{student?.address || 'Not specified'}</strong> • Stop: <strong>{studentStop}</strong>
                      </p>
                    </div>
                    <Badge variant="green">Verified Stop</Badge>
                  </div>

                  {matchedRoute.stops && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                        Bus Route Trajectory & Stops
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {matchedRoute.stops.split(',').map((stop: string, idx: number) => {
                          const isMyStop =
                            (studentStop && stop.toLowerCase().includes(studentStop.toLowerCase())) ||
                            (student?.address && stop.toLowerCase().includes(student.address.toLowerCase()));
                          return (
                            <span
                              key={idx}
                              className={`text-xs px-3 py-1 rounded-full font-bold flex items-center gap-1.5 ${
                                isMyStop
                                  ? 'bg-emerald-600 text-white shadow-xs'
                                  : 'bg-white border border-slate-200 text-slate-700'
                              }`}
                            >
                              <MapPin className="w-3 h-3" />
                              <span>{stop.trim()}</span>
                              {isMyStop && <span className="text-[9px] uppercase bg-emerald-800 px-1.5 py-0.2 rounded-full">Your Stop</span>}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Fellow Students Commuting via Your Address Route (Live from Student DB) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-slate-900 flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-emerald-600" />
                      Students Commuting on {matchedRoute.routeName} ({commuters.length})
                    </h4>
                  </div>

                  {commuters.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-xl">No fellow Day Scholar commuters assigned to this route yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                          <tr>
                            <th className="px-4 py-2.5">Roll No</th>
                            <th className="px-4 py-2.5">Student Commuter</th>
                            <th className="px-4 py-2.5">Enrolled Class</th>
                            <th className="px-4 py-2.5">Boarding Stop / Address</th>
                            <th className="px-4 py-2.5">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium">
                          {commuters.map((c: any, i: number) => (
                            <tr key={c._id || i} className="hover:bg-slate-50/80 transition-colors">
                              <td className="px-4 py-2.5 font-mono text-slate-600">{c.rollNo}</td>
                              <td className="px-4 py-2.5 font-bold text-slate-900">{c.name}</td>
                              <td className="px-4 py-2.5 text-slate-700">{c.gradeClass}{c.section ? `-${c.section}` : ''}</td>
                              <td className="px-4 py-2.5 text-emerald-700 font-semibold flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                <span>{c.busStop || c.address || 'Route Stop'}</span>
                              </td>
                              <td className="px-4 py-2.5">
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                                  Active Commuter
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </ElevatedCard>
        </div>
      )}

      {/* All Institutional Bus Routes */}
      <div className="space-y-4">
        <div>
          <h2 className="text-base font-black text-slate-900 tracking-tight">Institutional Transport Bus Fleet</h2>
          <p className="text-xs text-slate-500 mt-0.5">Live registry of active institutional bus routes across the campus</p>
        </div>

        {routes.length === 0 ? (
          <ElevatedCard hoverable={false} className="py-12 text-center space-y-2 text-slate-500">
            <Bus className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-700">No transport bus routes configured yet.</p>
            <p className="text-[11px] text-slate-400">
              {canManage ? 'Click "Add Bus Route" to register transport routes and driver contacts.' : 'Bus routes will appear here once added by administration.'}
            </p>
          </ElevatedCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {routes.map((r) => {
              const isAllocated = isStudentOrParent && matchedRoute && r.routeName === matchedRoute.routeName;
              return (
                <ElevatedCard
                  key={r._id || r.id}
                  hoverable
                  className={`space-y-3 ${isAllocated ? 'ring-2 ring-emerald-500 bg-emerald-50/20' : ''}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 font-bold flex items-center justify-center">
                        <Bus className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{r.routeName}</h3>
                          {isAllocated && (
                            <Badge variant="green" size="sm">{isParent ? "Child's Bus" : "Your Bus"}</Badge>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">Bus Vehicle: <strong>{r.vehicleNo}</strong></p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="green">{r.allocatedStudents || 0} Students</Badge>
                      {canManage && (
                        <button
                          onClick={() => handleDeleteRoute(r._id)}
                          className="p-1 text-slate-300 hover:text-rose-600 transition-colors"
                          title="Delete Route"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                    <p className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span><strong className="text-slate-800">Driver Contact:</strong> {r.driver} ({r.phone})</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span><strong className="text-slate-800">Timings:</strong> Pickup {r.morningPickup} • Drop {r.eveningDrop}</span>
                    </p>
                    <p className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span><strong className="text-slate-800">Route Stops:</strong> {r.stops || 'Direct Route'}</span>
                    </p>
                  </div>
                </ElevatedCard>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Route Modal */}
      {showAddRoute && canManage && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Register New Bus Route</h3>
              <button onClick={() => setShowAddRoute(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateRoute} className="space-y-3 text-xs mt-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Route Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Route 4 — City Center to Campus"
                  value={routeForm.routeName}
                  onChange={(e) => setRouteForm({ ...routeForm, routeName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Vehicle Plate No *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. DL-01-AB-1042"
                    value={routeForm.vehicleNo}
                    onChange={(e) => setRouteForm({ ...routeForm, vehicleNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Seating Capacity</label>
                  <input
                    type="number"
                    min="10"
                    max="80"
                    value={routeForm.capacity}
                    onChange={(e) => setRouteForm({ ...routeForm, capacity: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Driver Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Driver full name"
                    value={routeForm.driver}
                    onChange={(e) => setRouteForm({ ...routeForm, driver: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Driver Phone *</label>
                  <input
                    type="text"
                    required
                    placeholder="+91 98765 00001"
                    value={routeForm.phone}
                    onChange={(e) => setRouteForm({ ...routeForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Morning Pickup</label>
                  <input
                    type="text"
                    value={routeForm.morningPickup}
                    onChange={(e) => setRouteForm({ ...routeForm, morningPickup: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Evening Drop</label>
                  <input
                    type="text"
                    value={routeForm.eveningDrop}
                    onChange={(e) => setRouteForm({ ...routeForm, eveningDrop: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Route Stops (comma-separated)</label>
                <input
                  type="text"
                  placeholder="Stop 1, Stop 2, Stop 3"
                  value={routeForm.stops}
                  onChange={(e) => setRouteForm({ ...routeForm, stops: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAddRoute(false)}>Cancel</PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Bus Route'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

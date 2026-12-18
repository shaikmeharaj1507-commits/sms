import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Bus,
  MapPin,
  CalendarClock,
  Wrench,
  IndianRupee,
  Fuel,
  Plus,
  Edit3,
  Trash2,
  X,
  CheckCircle2,
  Clock,
  Phone,
  Search,
  Route,
} from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const TransportManagerDashboard: React.FC = () => {
  const [data, setData] = useState<any>({
    activeRoutesCount: 0,
    totalVehiclesCount: 0,
    inTransitCount: 0,
    maintenanceCount: 0,
    scheduledTripsCount: 0,
    allocatedStudentsCount: 0,
    totalFuelCost: 0,
    totalMaintenanceCost: 0,
    totalFleetExpense: 0,
    routes: [],
    vehicles: [],
    scheduledTrips: [],
    maintenanceLogs: [],
  });
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [tripSearch, setTripSearch] = useState('');
  const [tripStatusFilter, setTripStatusFilter] = useState<string>('ALL');
  const [fleetTab, setFleetTab] = useState<'BUSES' | 'ROUTES'>('BUSES');

  // Modal toggles
  const [showCostModal, setShowCostModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showBusModal, setShowBusModal] = useState(false);
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Forms
  const [maintForm, setMaintForm] = useState({
    vehicleId: '',
    logType: 'FUEL',
    cost: '',
    odometerKm: '',
    fuelLiters: '',
    serviceDate: new Date().toISOString().split('T')[0],
    nextDueDate: '',
    notes: '',
  });

  const [scheduleForm, setScheduleForm] = useState({
    location: '',
    routeId: '',
    vehicleId: '',
    vehicleNo: '',
    driverName: '',
    driverPhone: '',
    direction: 'MORNING_PICKUP',
    date: new Date().toISOString().split('T')[0],
    departureTime: '07:30 AM',
    arrivalTime: '08:30 AM',
    notes: '',
  });

  const [busForm, setBusForm] = useState({
    registrationNo: '',
    model: 'School Bus (40 Seater)',
    driverName: '',
    driverPhone: '',
    routeName: '',
    location: 'Campus Depot',
    fuelLevel: '100%',
    status: 'IDLE_CAMPUS',
  });

  const [routeForm, setRouteForm] = useState({
    routeName: '',
    vehicleNo: '',
    driver: '',
    phone: '',
    morningPickup: '07:30 AM',
    eveningDrop: '03:45 PM',
    stops: '',
    capacity: '40',
  });

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 4500);
  };

  const fetchOverview = useCallback(async () => {
    try {
      const res = await API.get('/transport/dashboard');
      if (res.data?.data) {
        const d = res.data.data;
        setData(d);
        if (d.vehicles?.length > 0) {
          setMaintForm((p) => ({ ...p, vehicleId: p.vehicleId || d.vehicles[0]._id }));
          setScheduleForm((p) => ({
            ...p,
            vehicleId: p.vehicleId || d.vehicles[0]._id,
            vehicleNo: p.vehicleNo || d.vehicles[0].registrationNo,
            driverName: p.driverName || d.vehicles[0].driverName,
            driverPhone: p.driverPhone || d.vehicles[0].driverPhone,
          }));
        }
      }
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to load transport operations.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  useRealtimeSync(['transport_updated', 'student_updated'], () => {
    void fetchOverview();
  });

  const openScheduleModalForCreate = () => {
    const firstVehicle = data.vehicles?.[0];
    setEditingTripId(null);
    setScheduleForm({
      location: '',
      routeId: '',
      vehicleId: firstVehicle?._id || '',
      vehicleNo: firstVehicle?.registrationNo || '',
      driverName: firstVehicle?.driverName || '',
      driverPhone: firstVehicle?.driverPhone || '',
      direction: 'MORNING_PICKUP',
      date: new Date().toISOString().split('T')[0],
      departureTime: '07:30 AM',
      arrivalTime: '08:30 AM',
      notes: '',
    });
    setShowScheduleModal(true);
  };

  const openScheduleModalForEdit = (trip: any) => {
    setEditingTripId(trip._id);
    setScheduleForm({
      location: trip.location || trip.routeName || '',
      routeId: trip.routeId || '',
      vehicleId: trip.vehicleId || '',
      vehicleNo: trip.vehicleNo || '',
      driverName: trip.driverName || '',
      driverPhone: trip.driverPhone || '',
      direction: trip.direction || 'MORNING_PICKUP',
      date: trip.date || new Date().toISOString().split('T')[0],
      departureTime: trip.departureTime || '07:30 AM',
      arrivalTime: trip.arrivalTime || '',
      notes: trip.notes || '',
    });
    setShowScheduleModal(true);
  };

  const handleSaveScheduledTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = editingTripId
        ? await API.put(`/transport/trips/${editingTripId}`, scheduleForm)
        : await API.post('/transport/trips/schedule', scheduleForm);
      flash(res.data?.message || (editingTripId ? 'Trip schedule updated.' : 'Bus trip scheduled!'));
      setShowScheduleModal(false);
      setEditingTripId(null);
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to schedule bus trip.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTripStatusUpdate = async (tripId: string, status: string) => {
    try {
      const res = await API.put(`/transport/trips/${tripId}`, { status });
      flash(res.data?.message || `Trip marked ${status}.`);
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to update trip status.', 'error');
    }
  };

  const handleDeleteTrip = async (tripId: string) => {
    if (!window.confirm('Remove this scheduled bus trip?')) return;
    try {
      const res = await API.delete(`/transport/trips/${tripId}`);
      flash(res.data?.message || 'Scheduled trip removed.');
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to delete trip.', 'error');
    }
  };

  const handleLogMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await API.post('/transport/maintenance', maintForm);
      flash(res.data?.message || 'Fuel / maintenance cost saved.');
      setMaintForm((p) => ({ ...p, cost: '', odometerKm: '', fuelLiters: '', nextDueDate: '', notes: '' }));
      setShowCostModal(false);
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to save cost entry.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCostLog = async (id: string) => {
    if (!window.confirm('Delete this fuel/maintenance cost entry?')) return;
    try {
      await API.delete(`/transport/maintenance/${id}`);
      flash('Cost entry removed.');
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to delete entry.', 'error');
    }
  };

  const handleCreateBus = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await API.post('/transport/vehicles', busForm);
      flash(res.data?.message || 'Bus added to fleet.');
      setBusForm({
        registrationNo: '',
        model: 'School Bus (40 Seater)',
        driverName: '',
        driverPhone: '',
        routeName: '',
        location: 'Campus Depot',
        fuelLevel: '100%',
        status: 'IDLE_CAMPUS',
      });
      setShowBusModal(false);
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to register bus.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleBusStatus = async (vehicle: any, nextStatus: string) => {
    try {
      await API.put(`/transport/vehicles/${vehicle._id}`, { status: nextStatus });
      flash(`Updated ${vehicle.vehicleCode} status.`);
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to update bus status.', 'error');
    }
  };

  const handleDeleteBus = async (vehicleId: string) => {
    if (!window.confirm('Remove this bus from fleet?')) return;
    try {
      await API.delete(`/transport/vehicles/${vehicleId}`);
      flash('Bus removed from fleet.');
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to delete bus.', 'error');
    }
  };

  const handleCreateRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await API.post('/transport/routes', routeForm);
      flash(res.data?.message || 'Route created successfully!');
      setRouteForm({
        routeName: '',
        vehicleNo: '',
        driver: '',
        phone: '',
        morningPickup: '07:30 AM',
        eveningDrop: '03:45 PM',
        stops: '',
        capacity: '40',
      });
      setShowRouteModal(false);
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to add route.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRoute = async (routeId: string) => {
    if (!window.confirm('Delete this bus route?')) return;
    try {
      await API.delete(`/transport/routes/${routeId}`);
      flash('Bus route removed.');
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to delete route.', 'error');
    }
  };

  const filteredTrips = useMemo(() => {
    const q = tripSearch.trim().toLowerCase();
    return (data.scheduledTrips || []).filter((t: any) => {
      const statusOk = tripStatusFilter === 'ALL' || t.status === tripStatusFilter;
      if (!statusOk) return false;
      if (!q) return true;
      return (
        (t.location || '').toLowerCase().includes(q) ||
        (t.routeName || '').toLowerCase().includes(q) ||
        (t.vehicleNo || '').toLowerCase().includes(q) ||
        (t.driverName || '').toLowerCase().includes(q)
      );
    });
  }, [data.scheduledTrips, tripSearch, tripStatusFilter]);

  return (
    <div className="space-y-6 pb-8">
      {/* Header Bar & Quick Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Transport &amp; Fleet Ops</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Schedule location-wise bus trips, assign buses, manage fleet routes &amp; track fuel and maintenance costs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton
            variant="outline"
            size="sm"
            icon={<Route className="w-4 h-4" />}
            onClick={() => setShowRouteModal(true)}
          >
            Add Route
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<Bus className="w-4 h-4" />}
            onClick={() => setShowBusModal(true)}
          >
            Add Bus
          </PillButton>
          <PillButton
            variant="blue"
            size="sm"
            icon={<IndianRupee className="w-4 h-4" />}
            onClick={() => setShowCostModal(true)}
          >
            Fuel &amp; Maintenance Cost
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<CalendarClock className="w-4 h-4" />}
            onClick={openScheduleModalForCreate}
          >
            Schedule Bus Trip
          </PillButton>
        </div>
      </div>

      {msg && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold border ${
            msg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          title="Scheduled Bus Trips"
          value={loading ? '...' : String(data.scheduledTripsCount ?? (data.scheduledTrips || []).length)}
          icon={<CalendarClock className="w-5 h-5" />}
          badgeText="Location Synced"
          colorScheme="indigo"
        />
        <StatCard
          title="Fleet Buses"
          value={loading ? '...' : String(data.totalVehiclesCount)}
          icon={<Bus className="w-5 h-5" />}
          badgeText={`${data.maintenanceCount || 0} In Service`}
          colorScheme="blue"
        />
        <StatCard
          title="Active Routes"
          value={loading ? '...' : String(data.activeRoutesCount)}
          icon={<MapPin className="w-5 h-5" />}
          badgeText={`${data.allocatedStudentsCount || 0} Riders`}
          colorScheme="green"
        />
        <StatCard
          title="Fuel & Maint. Cost"
          value={loading ? '...' : `₹${Number(data.totalFleetExpense || 0).toLocaleString('en-IN')}`}
          icon={<Wrench className="w-5 h-5" />}
          badgeText={`Fuel ₹${Number(data.totalFuelCost || 0).toLocaleString('en-IN')}`}
          colorScheme="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left / Main: Scheduled Bus Trips (Location + Bus Provided) */}
        <div className="lg:col-span-7 space-y-6">
          <ElevatedCard
            title="Scheduled Bus Trips by Location"
            subtitle="Shows each pickup/drop location, assigned bus, timing, and driver contact"
            action={
              <PillButton
                variant="green"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={openScheduleModalForCreate}
              >
                Schedule Trip
              </PillButton>
            }
          >
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-4 mt-1">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search location, bus no, driver..."
                  value={tripSearch}
                  onChange={(e) => setTripSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {['ALL', 'SCHEDULED', 'COMPLETED', 'CANCELLED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTripStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                      tripStatusFilter === st
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>

            {filteredTrips.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-xs text-slate-500">
                <CalendarClock className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="font-bold text-slate-700">No bus trips scheduled yet.</p>
                <p className="text-[11px] text-slate-400">
                  Click &quot;Schedule Bus Trip&quot; to assign a bus and timing for any location.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredTrips.map((trip: any) => (
                  <div
                    key={trip._id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white transition-all space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 font-black text-slate-900 text-sm">
                            <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                            {trip.location || trip.routeName}
                          </span>
                          <Badge
                            variant={
                              trip.status === 'COMPLETED'
                                ? 'green'
                                : trip.status === 'CANCELLED'
                                ? 'red'
                                : 'blue'
                            }
                            size="sm"
                          >
                            {trip.status}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
                          <span className="inline-flex items-center gap-1 font-bold text-blue-800 bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-200">
                            <Bus className="w-3.5 h-3.5" />
                            Bus Provided: {trip.vehicleCode ? `${trip.vehicleCode} · ` : ''}
                            {trip.vehicleNo}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {trip.date} · {trip.departureTime || '07:30 AM'}
                            {trip.arrivalTime ? ` → ${trip.arrivalTime}` : ''}
                          </span>
                          <span className="font-semibold text-slate-500">
                            {(trip.direction || 'MORNING_PICKUP').replace(/_/g, ' ')}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-500">
                          Driver: <strong className="text-slate-700">{trip.driverName || 'Assigned'}</strong>
                          {trip.driverPhone ? ` (${trip.driverPhone})` : ''}
                          {trip.notes ? ` • ${trip.notes}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openScheduleModalForEdit(trip)}
                          className="p-1.5 rounded-lg bg-white border border-slate-200 text-blue-600 hover:bg-blue-50 cursor-pointer"
                          title="Edit Scheduled Trip"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTrip(trip._id)}
                          className="p-1.5 rounded-lg bg-white border border-slate-200 text-rose-500 hover:bg-rose-50 cursor-pointer"
                          title="Delete Trip"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {trip.status === 'SCHEDULED' && (
                      <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-200/70">
                        <button
                          type="button"
                          onClick={() => handleTripStatusUpdate(trip._id, 'COMPLETED')}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Mark Completed
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTripStatusUpdate(trip._id, 'CANCELLED')}
                          className="px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer"
                        >
                          Cancel Trip
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </ElevatedCard>

          {/* Fuel & Maintenance Cost Ledger */}
          <ElevatedCard
            title="Fuel & Maintenance Cost Ledger"
            subtitle={`Fuel: ₹${Number(data.totalFuelCost || 0).toLocaleString('en-IN')} · Service & Repairs: ₹${Number(data.totalMaintenanceCost || 0).toLocaleString('en-IN')}`}
            action={
              <PillButton
                variant="blue"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setShowCostModal(true)}
              >
                Add Fuel / Maint. Cost
              </PillButton>
            }
          >
            {data.maintenanceLogs.length === 0 ? (
              <div className="py-8 text-center space-y-2 text-xs text-slate-500">
                <Fuel className="w-8 h-8 text-slate-300 mx-auto" />
                <p>No fuel or maintenance costs recorded yet.</p>
                <p className="text-[11px] text-slate-400">
                  Click &quot;Fuel &amp; Maintenance Cost&quot; to log fuel fills, services, or repairs.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs mt-1">
                {data.maintenanceLogs.map((log: any) => (
                  <div key={log._id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-slate-900">{log.registrationNo}</span>
                        <Badge variant={log.logType === 'FUEL' ? 'blue' : 'amber'} size="sm">
                          {log.logType}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {log.serviceDate}
                        {log.fuelLiters ? ` · ${log.fuelLiters} L` : ''}
                        {log.odometerKm ? ` · ${log.odometerKm} km` : ''}
                        {log.notes ? ` · ${log.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-black text-slate-900 text-sm">
                        ₹{Number(log.cost || 0).toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCostLog(log._id)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Delete cost entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ElevatedCard>
        </div>

        {/* Right: Bus Fleet & Routes Management */}
        <div className="lg:col-span-5 space-y-6">
          <ElevatedCard
            title="Fleet Buses & Routes"
            subtitle="Manage buses available for location assignment and active routes"
            action={
              <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setFleetTab('BUSES')}
                  className={`px-3 py-1 rounded-full cursor-pointer ${
                    fleetTab === 'BUSES' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  Buses ({data.vehicles.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFleetTab('ROUTES')}
                  className={`px-3 py-1 rounded-full cursor-pointer ${
                    fleetTab === 'ROUTES' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  Routes ({data.routes.length})
                </button>
              </div>
            }
          >
            {fleetTab === 'BUSES' ? (
              data.vehicles.length === 0 ? (
                <div className="py-10 text-center space-y-2 text-xs text-slate-500">
                  <Bus className="w-8 h-8 text-slate-300 mx-auto" />
                  <p>No buses added yet.</p>
                  <PillButton variant="outline" size="sm" onClick={() => setShowBusModal(true)}>
                    Register First Bus
                  </PillButton>
                </div>
              ) : (
                <div className="space-y-3 mt-1">
                  {data.vehicles.map((v: any) => (
                    <div
                      key={v._id}
                      className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-black text-slate-900">
                            {v.vehicleCode} · {v.registrationNo}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {v.model || 'Campus Bus'} · Base: {v.location || 'Campus Depot'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant={
                              v.status === 'MAINTENANCE'
                                ? 'amber'
                                : v.status === 'EN_ROUTE'
                                ? 'blue'
                                : 'green'
                            }
                            size="sm"
                          >
                            {v.status === 'IDLE_CAMPUS' ? 'READY' : v.status}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => handleDeleteBus(v._id)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Delete Bus"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-600">
                        <span>
                          Driver: <strong>{v.driverName}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" /> {v.driverPhone}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 pt-1 border-t border-slate-200/70">
                        <span className="text-[10px] font-bold text-slate-500">Set Status:</span>
                        <select
                          value={v.status}
                          onChange={(e) => handleToggleBusStatus(v, e.target.value)}
                          className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700"
                        >
                          <option value="IDLE_CAMPUS">Ready at Campus</option>
                          <option value="EN_ROUTE">Active / Assigned</option>
                          <option value="MAINTENANCE">In Maintenance</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : data.routes.length === 0 ? (
              <div className="py-10 text-center space-y-2 text-xs text-slate-500">
                <MapPin className="w-8 h-8 text-slate-300 mx-auto" />
                <p>No transport routes configured yet.</p>
                <PillButton variant="outline" size="sm" onClick={() => setShowRouteModal(true)}>
                  Add First Route
                </PillButton>
              </div>
            ) : (
              <div className="space-y-3 mt-1">
                {data.routes.map((r: any) => (
                  <div
                    key={r._id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-black text-slate-900">{r.routeName}</p>
                        <p className="text-[11px] text-slate-500">
                          Bus: <strong>{r.vehicleNo}</strong> · Driver: {r.driver} ({r.phone})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRoute(r._id)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Delete Route"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] text-emerald-700 font-semibold">
                      Stops: {r.stops || r.routeName}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Morning: {r.morningPickup} · Evening: {r.eveningDrop} · Cap: {r.capacity || 40}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </ElevatedCard>
        </div>
      </div>

      {/* Modal 1: Schedule Bus Trip (Location + Bus Provided) */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-lg shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                {editingTripId ? 'Edit Scheduled Bus Trip' : 'Schedule Bus Trip'}
              </h3>
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveScheduledTrip} className="space-y-3.5 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Pickup / Drop Location (Area &amp; Stops) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Madhapur → Hitech City → Campus"
                  value={scheduleForm.location}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, location: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {data.routes.length > 0 && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Linked Route Preset (Optional)
                  </label>
                  <select
                    value={scheduleForm.routeId}
                    onChange={(e) => {
                      const r = data.routes.find((rt: any) => rt._id === e.target.value);
                      setScheduleForm((prev) => ({
                        ...prev,
                        routeId: e.target.value,
                        location: r ? r.stops || r.routeName : prev.location,
                        vehicleNo: r ? r.vehicleNo : prev.vehicleNo,
                        driverName: r ? r.driver : prev.driverName,
                        driverPhone: r ? r.phone : prev.driverPhone,
                      }));
                    }}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    <option value="">Custom Location / Manual</option>
                    {data.routes.map((r: any) => (
                      <option key={r._id} value={r._id}>
                        {r.routeName} ({r.vehicleNo})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Bus Provided for Location *
                  </label>
                  {data.vehicles.length > 0 ? (
                    <select
                      value={scheduleForm.vehicleId}
                      onChange={(e) => {
                        const v = data.vehicles.find((vh: any) => vh._id === e.target.value);
                        setScheduleForm((prev) => ({
                          ...prev,
                          vehicleId: e.target.value,
                          vehicleNo: v ? v.registrationNo : prev.vehicleNo,
                          driverName: v ? v.driverName : prev.driverName,
                          driverPhone: v ? v.driverPhone : prev.driverPhone,
                        }));
                      }}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="">Select Bus or Enter Reg No...</option>
                      {data.vehicles.map((v: any) => (
                        <option key={v._id} value={v._id}>
                          {v.vehicleCode} · {v.registrationNo} ({v.driverName})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      placeholder="e.g. TS09UB1042"
                      value={scheduleForm.vehicleNo}
                      onChange={(e) =>
                        setScheduleForm({ ...scheduleForm, vehicleNo: e.target.value.toUpperCase() })
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 uppercase"
                    />
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bus Number (Reg No) *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. TS09UB1042"
                    value={scheduleForm.vehicleNo}
                    onChange={(e) =>
                      setScheduleForm({ ...scheduleForm, vehicleNo: e.target.value.toUpperCase() })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Schedule Date *</label>
                  <input
                    type="date"
                    required
                    value={scheduleForm.date}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, date: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Trip Shift</label>
                  <select
                    value={scheduleForm.direction}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, direction: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    <option value="MORNING_PICKUP">Morning Pickup</option>
                    <option value="EVENING_DROP">Evening Drop</option>
                    <option value="SPECIAL_TRIP">Special / Event Trip</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Departure Time *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 07:30 AM"
                    value={scheduleForm.departureTime}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, departureTime: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Est. Arrival Time</label>
                  <input
                    type="text"
                    placeholder="e.g. 08:30 AM"
                    value={scheduleForm.arrivalTime}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, arrivalTime: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Driver Name</label>
                  <input
                    type="text"
                    placeholder="Driver full name"
                    value={scheduleForm.driverName}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, driverName: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Driver Phone</label>
                  <input
                    type="text"
                    placeholder="Contact phone"
                    value={scheduleForm.driverPhone}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, driverPhone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Optional boarding instructions..."
                  value={scheduleForm.notes}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, notes: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowScheduleModal(false)}
                >
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>
                  {submitting ? 'Saving...' : editingTripId ? 'Update Trip Schedule' : 'Schedule Bus Trip'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Enter Fuel & Maintenance Cost */}
      {showCostModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Enter Fuel &amp; Maintenance Cost</h3>
              <button
                type="button"
                onClick={() => setShowCostModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {data.vehicles.length === 0 ? (
              <div className="py-6 text-center space-y-3 text-xs text-slate-600">
                <p>No buses registered yet. Please add a bus first.</p>
                <PillButton
                  variant="green"
                  size="sm"
                  onClick={() => {
                    setShowCostModal(false);
                    setShowBusModal(true);
                  }}
                >
                  Add Bus Now
                </PillButton>
              </div>
            ) : (
              <form onSubmit={handleLogMaintenance} className="space-y-3.5 mt-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Bus / Vehicle *</label>
                    <select
                      required
                      value={maintForm.vehicleId}
                      onChange={(e) => setMaintForm({ ...maintForm, vehicleId: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      {data.vehicles.map((v: any) => (
                        <option key={v._id} value={v._id}>
                          {v.vehicleCode} ({v.registrationNo})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Expense Type *</label>
                    <select
                      value={maintForm.logType}
                      onChange={(e) => setMaintForm({ ...maintForm, logType: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="FUEL">Fuel Cost</option>
                      <option value="SERVICE">Routine Service</option>
                      <option value="REPAIR">Repair Cost</option>
                      <option value="INSURANCE">Insurance / PUC</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Cost Amount (₹) *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      placeholder="e.g. 4500"
                      value={maintForm.cost}
                      onChange={(e) => setMaintForm({ ...maintForm, cost: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Date *</label>
                    <input
                      type="date"
                      required
                      value={maintForm.serviceDate}
                      onChange={(e) => setMaintForm({ ...maintForm, serviceDate: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Odometer (km)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="e.g. 42150"
                      value={maintForm.odometerKm}
                      onChange={(e) => setMaintForm({ ...maintForm, odometerKm: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Fuel Liters</label>
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      placeholder="e.g. 45"
                      value={maintForm.fuelLiters}
                      onChange={(e) => setMaintForm({ ...maintForm, fuelLiters: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Notes (Pump / Garage / Bill Ref)</label>
                  <input
                    type="text"
                    placeholder="e.g. HP Fuel Station / Full tank diesel"
                    value={maintForm.notes}
                    onChange={(e) => setMaintForm({ ...maintForm, notes: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <PillButton
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowCostModal(false)}
                  >
                    Cancel
                  </PillButton>
                  <PillButton type="submit" variant="blue" size="sm" disabled={submitting}>
                    {submitting ? 'Saving...' : 'Save Cost Entry'}
                  </PillButton>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal 3: Add Bus / Vehicle */}
      {showBusModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Add Fleet Bus</h3>
              <button
                type="button"
                onClick={() => setShowBusModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateBus} className="space-y-3.5 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Registration Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. TS09UB1042"
                  value={busForm.registrationNo}
                  onChange={(e) => setBusForm({ ...busForm, registrationNo: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bus Model</label>
                  <input
                    type="text"
                    value={busForm.model}
                    onChange={(e) => setBusForm({ ...busForm, model: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Parking / Base Location</label>
                  <input
                    type="text"
                    value={busForm.location}
                    onChange={(e) => setBusForm({ ...busForm, location: e.target.value })}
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
                    value={busForm.driverName}
                    onChange={(e) => setBusForm({ ...busForm, driverName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Driver Phone *</label>
                  <input
                    type="text"
                    required
                    value={busForm.driverPhone}
                    onChange={(e) => setBusForm({ ...busForm, driverPhone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowBusModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Register Bus'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: Add Bus Route */}
      {showRouteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Add Bus Route</h3>
              <button
                type="button"
                onClick={() => setShowRouteModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateRoute} className="space-y-3.5 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Route Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Route 4 - Kukatpally Express"
                  value={routeForm.routeName}
                  onChange={(e) => setRouteForm({ ...routeForm, routeName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bus Reg No *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. TS09UB1042"
                    value={routeForm.vehicleNo}
                    onChange={(e) => setRouteForm({ ...routeForm, vehicleNo: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Seat Capacity</label>
                  <input
                    type="number"
                    min={1}
                    value={routeForm.capacity}
                    onChange={(e) => setRouteForm({ ...routeForm, capacity: e.target.value })}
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
                <label className="block font-bold text-slate-700 mb-1">Locations / Stops Covered</label>
                <input
                  type="text"
                  placeholder="e.g. KPHB → JNTU → Miyapur → Campus"
                  value={routeForm.stops}
                  onChange={(e) => setRouteForm({ ...routeForm, stops: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowRouteModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Route'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

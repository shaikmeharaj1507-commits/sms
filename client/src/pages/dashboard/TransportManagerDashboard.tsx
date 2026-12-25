import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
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
  AlertCircle,
  Loader2,
} from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

interface BulkCostRow {
  vehicleId: string;
  vehicleCode: string;
  registrationNo: string;
  location: string;
  driverName: string;
  fuelCost: string;
  fuelLiters: string;
  maintenanceCost: string;
  maintenanceType: 'SERVICE' | 'REPAIR' | 'INSURANCE';
  odometerKm: string;
  notes: string;
}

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
  const [modalError, setModalError] = useState<string | null>(null);
  const [tripSearch, setTripSearch] = useState('');
  const [tripStatusFilter, setTripStatusFilter] = useState<string>('ALL');
  const [fleetTab, setFleetTab] = useState<'BUSES' | 'ROUTES'>('BUSES');

  // Modals
  const [showCostModal, setShowCostModal] = useState(false);
  const [costModalMode, setCostModalMode] = useState<'SINGLE' | 'ALL_BUSES'>('SINGLE');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showBusModal, setShowBusModal] = useState(false);
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Single-bus cost form
  const [maintForm, setMaintForm] = useState({
    vehicleId: '',
    location: '',
    fuelCost: '',
    fuelLiters: '',
    maintenanceCost: '',
    maintenanceType: 'SERVICE' as 'SERVICE' | 'REPAIR' | 'INSURANCE',
    odometerKm: '',
    serviceDate: new Date().toISOString().split('T')[0],
    notes: '',
  });
  const [bulkDate, setBulkDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [bulkCostRows, setBulkCostRows] = useState<BulkCostRow[]>([]);

  // Schedule trip form (supports number of buses & multi-bus selection)
  const [scheduleForm, setScheduleForm] = useState({
    location: '',
    routeId: '',
    busCount: 1,
    vehicleIds: [] as string[],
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
    setTimeout(() => setMsg(null), 5000);
  };

  const resolveBusPlace = useCallback((vehicle: any, trips: any[], routes: any[]): string => {
    if (!vehicle) return 'Campus Depot';
    if (vehicle.scheduledLocation) return vehicle.scheduledLocation;
    const regUpper = String(vehicle.registrationNo || '').toUpperCase();
    const matchedTrip = (trips || []).find(
      (t: any) =>
        (t.vehicleId && String(t.vehicleId) === String(vehicle._id)) ||
        (Array.isArray(t.assignedBuses) &&
          t.assignedBuses.some(
            (b: any) =>
              (b.vehicleId && String(b.vehicleId) === String(vehicle._id)) ||
              (b.vehicleNo && b.vehicleNo.toUpperCase() === regUpper)
          )) ||
        String(t.vehicleNo || '').toUpperCase().includes(regUpper)
    );
    if (matchedTrip?.location) return matchedTrip.location;
    const matchedRoute = (routes || []).find((r: any) => String(r.vehicleNo || '').toUpperCase() === regUpper);
    if (matchedRoute) return matchedRoute.stops || matchedRoute.routeName;
    if (vehicle.routeName && vehicle.routeName !== 'Unassigned') return vehicle.routeName;
    return vehicle.location || 'Campus Depot';
  }, []);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await API.get('/transport/dashboard');
      if (res.data?.data) {
        const d = res.data.data;
        setData(d);
      }
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to load transport operations.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  const [searchParams, setSearchParams] = useSearchParams();
  const rawSection = searchParams.get('section');
  const activeSection: 'overview' | 'trips' | 'fleet' | 'fuel' =
    rawSection && ['trips', 'fleet', 'fuel'].includes(rawSection)
      ? (rawSection as 'trips' | 'fleet' | 'fuel')
      : 'overview';

  const goToSection = useCallback(
    (sec: 'overview' | 'trips' | 'fleet' | 'fuel') => {
      if (sec === 'overview') {
        setSearchParams({});
      } else {
        setSearchParams({ section: sec });
      }
    },
    [setSearchParams]
  );

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSection]);

  useRealtimeSync(['transport_updated', 'student_updated'], () => {
    void fetchOverview();
  });

  // Open modals cleanly
  const openBusModal = () => {
    setModalError(null);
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
    setShowBusModal(true);
  };

  const openRouteModal = () => {
    setModalError(null);
    setShowRouteModal(true);
  };

  const openScheduleModalForCreate = () => {
    setModalError(null);
    setEditingTripId(null);
    const firstVehicle = data.vehicles?.[0];
    setScheduleForm({
      location: '',
      routeId: '',
      busCount: 1,
      vehicleIds: firstVehicle ? [firstVehicle._id] : [],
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
    setModalError(null);
    setEditingTripId(trip._id);
    const ids = Array.isArray(trip.assignedBuses) && trip.assignedBuses.length > 0
      ? trip.assignedBuses.map((b: any) => b.vehicleId).filter(Boolean)
      : trip.vehicleId
      ? [trip.vehicleId]
      : [];
    setScheduleForm({
      location: trip.location || trip.routeName || '',
      routeId: trip.routeId || '',
      busCount: Number(trip.busCount) || Math.max(1, ids.length),
      vehicleIds: ids,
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

  const openCostModal = (preselectedVehicle?: any, initialMode: 'SINGLE' | 'ALL_BUSES' = 'SINGLE') => {
    setModalError(null);
    const vehicles = data.vehicles || [];
    const target = preselectedVehicle || vehicles[0];
    const autoPlace = target ? resolveBusPlace(target, data.scheduledTrips, data.routes) : '';
    setMaintForm({
      vehicleId: target?._id || '',
      location: autoPlace,
      fuelCost: '',
      fuelLiters: '',
      maintenanceCost: '',
      maintenanceType: 'SERVICE',
      odometerKm: '',
      serviceDate: new Date().toISOString().split('T')[0],
      notes: '',
    });

    setBulkDate(new Date().toISOString().split('T')[0]);
    setBulkCostRows(
      vehicles.map((v: any) => ({
        vehicleId: v._id,
        vehicleCode: v.vehicleCode || 'BUS',
        registrationNo: v.registrationNo,
        location: resolveBusPlace(v, data.scheduledTrips, data.routes),
        driverName: v.driverName || '',
        fuelCost: '',
        fuelLiters: '',
        maintenanceCost: '',
        maintenanceType: 'SERVICE',
        odometerKm: '',
        notes: '',
      }))
    );

    setCostModalMode(initialMode);
    setShowCostModal(true);
  };

  const handleToggleBusInSchedule = (vehicle: any) => {
    setScheduleForm((prev) => {
      const exists = prev.vehicleIds.includes(vehicle._id);
      const nextIds = exists
        ? prev.vehicleIds.filter((id) => id !== vehicle._id)
        : [...prev.vehicleIds, vehicle._id];
      const selectedDocs = (data.vehicles || []).filter((v: any) => nextIds.includes(v._id));
      return {
        ...prev,
        vehicleIds: nextIds,
        busCount: Math.max(1, nextIds.length),
        vehicleNo: selectedDocs.map((v: any) => v.registrationNo).join(', '),
        driverName: selectedDocs.map((v: any) => v.driverName).filter(Boolean).join(', '),
        driverPhone: selectedDocs[0]?.driverPhone || prev.driverPhone,
      };
    });
  };

  const handleBusCountChange = (val: string) => {
    const maxAvail = Math.max(1, (data.vehicles || []).length);
    const num = Math.min(maxAvail, Math.max(1, Number(val) || 1));
    setScheduleForm((prev) => {
      const allVehicles = data.vehicles || [];
      let nextIds = [...prev.vehicleIds];
      if (allVehicles.length > 0 && nextIds.length < num) {
        for (const v of allVehicles) {
          if (nextIds.length >= num) break;
          if (!nextIds.includes(v._id)) nextIds.push(v._id);
        }
      } else if (nextIds.length > num) {
        nextIds = nextIds.slice(0, num);
      }
      const selectedDocs = allVehicles.filter((v: any) => nextIds.includes(v._id));
      return {
        ...prev,
        busCount: num,
        vehicleIds: nextIds,
        vehicleNo: selectedDocs.length > 0 ? selectedDocs.map((v: any) => v.registrationNo).join(', ') : '',
        driverName: selectedDocs.length > 0 ? selectedDocs.map((v: any) => v.driverName).filter(Boolean).join(', ') : '',
        driverPhone: selectedDocs[0]?.driverPhone || prev.driverPhone,
      };
    });
  };

  // Submit handlers
  const handleSaveScheduledTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (!scheduleForm.location.trim()) {
      setModalError('Please enter the pickup/drop location or place name.');
      return;
    }
    if (scheduleForm.vehicleIds.length === 0 && !scheduleForm.vehicleNo.trim()) {
      setModalError('Please select at least one bus (or type bus registration number) for this location.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...scheduleForm,
        busCount: Math.max(scheduleForm.busCount || 1, scheduleForm.vehicleIds.length || 1),
      };
      const res = editingTripId
        ? await API.put(`/transport/trips/${editingTripId}`, payload)
        : await API.post('/transport/trips/schedule', payload);

      flash(res.data?.message || (editingTripId ? 'Trip schedule updated.' : 'Bus trip scheduled!'));
      setShowScheduleModal(false);
      setEditingTripId(null);
      await fetchOverview();
    } catch (err: any) {
      const errMsg = err.response?.data?.message || err.message || 'Failed to schedule bus trip.';
      setModalError(errMsg);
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

  const handleSaveCostModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (costModalMode === 'ALL_BUSES') {
      const entries = bulkCostRows
        .filter((r) => (Number(r.fuelCost) || 0) > 0 || (Number(r.maintenanceCost) || 0) > 0)
        .map((r) => ({
          vehicleId: r.vehicleId,
          registrationNo: r.registrationNo,
          location: r.location,
          fuelCost: Number(r.fuelCost) || 0,
          fuelLiters: Number(r.fuelLiters) || 0,
          maintenanceCost: Number(r.maintenanceCost) || 0,
          maintenanceType: r.maintenanceType,
          odometerKm: Number(r.odometerKm) || 0,
          serviceDate: bulkDate,
          notes: r.notes,
        }));

      if (entries.length === 0) {
        setModalError('Enter a Fuel Cost or Maintenance Cost for at least one bus.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await API.post('/transport/maintenance', { entries });
        flash(res.data?.message || 'Fuel & maintenance costs recorded for fleet buses!');
        setShowCostModal(false);
        await fetchOverview();
      } catch (err: any) {
        setModalError(err.response?.data?.message || err.message || 'Failed to save fleet costs.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // SINGLE BUS MODE
    if (!maintForm.vehicleId) {
      setModalError('Please select a bus.');
      return;
    }
    const fCost = Number(maintForm.fuelCost) || 0;
    const mCost = Number(maintForm.maintenanceCost) || 0;
    if (fCost <= 0 && mCost <= 0) {
      setModalError('Please enter Fuel Cost (₹) and/or Maintenance Cost (₹).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await API.post('/transport/maintenance', {
        vehicleId: maintForm.vehicleId,
        registrationNo: selectedSingleVehicle?.registrationNo || '',
        location: maintForm.location,
        fuelCost: fCost,
        fuelLiters: Number(maintForm.fuelLiters) || 0,
        maintenanceCost: mCost,
        maintenanceType: maintForm.maintenanceType,
        odometerKm: Number(maintForm.odometerKm) || 0,
        serviceDate: maintForm.serviceDate,
        notes: maintForm.notes,
      });
      flash(res.data?.message || 'Fuel / maintenance cost saved!');
      setShowCostModal(false);
      await fetchOverview();
    } catch (err: any) {
      setModalError(err.response?.data?.message || err.message || 'Failed to save cost entry.');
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
    setModalError(null);

    if (!busForm.registrationNo.trim() || !busForm.driverName.trim() || !busForm.driverPhone.trim()) {
      setModalError('Registration number, driver name, and driver phone are required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await API.post('/transport/vehicles', {
        ...busForm,
        registrationNo: busForm.registrationNo.trim().toUpperCase(),
        driverName: busForm.driverName.trim(),
        driverPhone: busForm.driverPhone.trim(),
      });
      flash(res.data?.message || 'Bus added to fleet!');
      setShowBusModal(false);
      await fetchOverview();
    } catch (err: any) {
      setModalError(err.response?.data?.message || err.message || 'Failed to register bus.');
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
    setModalError(null);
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
      setModalError(err.response?.data?.message || 'Failed to add route.');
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

  const selectedSingleVehicle = useMemo(
    () => (data.vehicles || []).find((v: any) => v._id === maintForm.vehicleId) || null,
    [data.vehicles, maintForm.vehicleId]
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Header Bar & Quick Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">Transport &amp; Fleet Ops</h1>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Register fleet buses, schedule multi-bus trips to locations &amp; manage fuel and maintenance costs per bus
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton
            variant="outline"
            size="sm"
            icon={<Route className="w-4 h-4" />}
            onClick={openRouteModal}
          >
            Add Route
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<Bus className="w-4 h-4" />}
            onClick={openBusModal}
          >
            Add Bus
          </PillButton>
          <PillButton
            variant="blue"
            size="sm"
            icon={<IndianRupee className="w-4 h-4" />}
            onClick={() => openCostModal(undefined, data.vehicles?.length > 1 ? 'ALL_BUSES' : 'SINGLE')}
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
          className={`px-4 py-3 rounded-2xl text-xs font-bold border flex items-center gap-2 ${
            msg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {msg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Individual Page Navigation Bar (syncs with sidebar ?section=...) */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2 text-xs">
        {[
          { key: 'overview' as const, label: 'Transport & Fleet Ops' },
          { key: 'trips' as const, label: 'Schedule Bus Trips' },
          { key: 'fleet' as const, label: 'Fleet Buses & Routes' },
          { key: 'fuel' as const, label: 'Fuel & Maintenance Cost' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => goToSection(tab.key)}
            className={`px-3.5 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
              activeSection === tab.key
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeSection === 'overview' && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div onClick={() => goToSection('trips')} className="cursor-pointer">
              <StatCard
                title="Scheduled Bus Trips"
                value={loading ? '...' : String(data.scheduledTripsCount ?? (data.scheduledTrips || []).length)}
                delayIndex={0}
                icon={<CalendarClock className="w-5 h-5" />}
                badgeText="Location Synced"
                colorScheme="indigo"
              />
            </div>
            <div onClick={() => { setFleetTab('BUSES'); goToSection('fleet'); }} className="cursor-pointer">
              <StatCard
                title="Fleet Buses"
                value={loading ? '...' : String(data.totalVehiclesCount)}
                delayIndex={1}
                icon={<Bus className="w-5 h-5" />}
                badgeText={`${data.maintenanceCount || 0} In Service`}
                colorScheme="blue"
              />
            </div>
            <div onClick={() => { setFleetTab('ROUTES'); goToSection('fleet'); }} className="cursor-pointer">
              <StatCard
                title="Active Routes"
                value={loading ? '...' : String(data.activeRoutesCount)}
                delayIndex={2}
                icon={<MapPin className="w-5 h-5" />}
                badgeText={`${data.allocatedStudentsCount || 0} Riders`}
                colorScheme="green"
              />
            </div>
            <div onClick={() => goToSection('fuel')} className="cursor-pointer">
              <StatCard
                title="Fuel & Maint. Cost"
                value={loading ? '...' : `₹${Number(data.totalFleetExpense || 0).toLocaleString('en-IN')}`}
                delayIndex={3}
                icon={<Wrench className="w-5 h-5" />}
                badgeText={`Fuel ₹${Number(data.totalFuelCost || 0).toLocaleString('en-IN')}`}
                colorScheme="amber"
              />
            </div>
          </div>

          <ElevatedCard
            title="Transport Modules"
            subtitle="Open each transport section individually from here or via the sidebar"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2 text-xs">
              <button
                type="button"
                onClick={() => goToSection('trips')}
                className="text-left p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-300 transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-900">Schedule Bus Trips</span>
                  <CalendarClock className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-[11px] text-slate-500">
                  Manage pickup/drop locations, multi-bus allocations, timings &amp; driver details ({(data.scheduledTrips || []).length} trips).
                </p>
              </button>

              <button
                type="button"
                onClick={() => goToSection('fleet')}
                className="text-left p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-300 transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-900">Fleet Buses &amp; Routes</span>
                  <Bus className="w-4 h-4 text-[#078653]" />
                </div>
                <p className="text-[11px] text-slate-500">
                  Register buses, track bus availability &amp; manage routes ({data.vehicles.length} buses · {data.routes.length} routes).
                </p>
              </button>

              <button
                type="button"
                onClick={() => goToSection('fuel')}
                className="text-left p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-300 transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-900">Fuel &amp; Maintenance Cost</span>
                  <IndianRupee className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-[11px] text-slate-500">
                  Record fuel &amp; repair bills per bus and audit total fleet expenses ({data.maintenanceLogs.length} entries).
                </p>
              </button>
            </div>
          </ElevatedCard>
        </div>
      )}

      {activeSection === 'trips' && (
          <div id="section-trips">
          <ElevatedCard
            title="Scheduled Bus Trips by Location"
            subtitle="Displays location, number of buses used, assigned buses, timing, and driver contacts"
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
              <div className="py-12 text-center space-y-2.5 text-xs text-slate-500">
                <CalendarClock className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="font-bold text-slate-700">
                  {data.vehicles.length === 0
                    ? 'Step 1: Register Buses in Fleet Buses & Routes first.'
                    : 'No bus trips scheduled yet.'}
                </p>
                <p className="text-[11px] text-slate-400">
                  {data.vehicles.length === 0
                    ? 'Once you add buses to Fleet Buses, you can select how many buses & which bus to schedule here.'
                    : 'Click "Schedule Bus Trip" to assign buses and timings to a location.'}
                </p>
                {data.vehicles.length === 0 && (
                  <div className="pt-1">
                    <PillButton variant="green" size="sm" icon={<Bus className="w-3.5 h-3.5" />} onClick={openBusModal}>
                      Add Fleet Bus Now
                    </PillButton>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredTrips.map((trip: any) => {
                  const busesList =
                    Array.isArray(trip.assignedBuses) && trip.assignedBuses.length > 0
                      ? trip.assignedBuses
                      : [{ vehicleCode: trip.vehicleCode, vehicleNo: trip.vehicleNo, driverName: trip.driverName, driverPhone: trip.driverPhone }];
                  const countUsed = Number(trip.busCount) || busesList.length || 1;

                  return (
                    <div
                      key={trip._id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white transition-all space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1 font-black text-slate-900 text-sm">
                              <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                              {trip.location || trip.routeName}
                            </span>
                            <Badge variant="neutral" size="sm">
                              {countUsed} Bus{countUsed > 1 ? 'es' : ''} Used
                            </Badge>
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

                          {/* Assigned Buses Details */}
                          <div className="flex flex-wrap gap-1.5">
                            {busesList.map((b: any, i: number) => (
                              <span
                                key={i}
                                className="inline-flex items-center gap-1.5 font-bold text-[#292D32] bg-[#ECFDF5] px-2.5 py-1 rounded-lg border border-[#A7F3D0] text-[11px]"
                              >
                                <Bus className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {b.vehicleCode ? `${b.vehicleCode} · ` : ''}
                                  {b.vehicleNo}
                                  {b.driverName ? ` (${b.driverName})` : ''}
                                </span>
                              </span>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
                            <span className="inline-flex items-center gap-1 font-semibold">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {trip.date} · {trip.departureTime || '07:30 AM'}
                              {trip.arrivalTime ? ` → ${trip.arrivalTime}` : ''}
                            </span>
                            <span className="font-semibold text-slate-500">
                              {(trip.direction || 'MORNING_PICKUP').replace(/_/g, ' ')}
                            </span>
                            {trip.notes && <span className="text-slate-500">• {trip.notes}</span>}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openScheduleModalForEdit(trip)}
                            className="p-1.5 rounded-lg bg-white border border-slate-200 text-[#078653] hover:bg-[#ECFDF5] cursor-pointer"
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
                        <div className="flex flex-wrap gap-2 pt-1.5 border-t border-slate-200/70">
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
                  );
                })}
              </div>
            )}
          </ElevatedCard>
          </div>
      )}

      {activeSection === 'fuel' && (
          <div id="section-fuel" className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              title="Total Fuel Spend"
              value={loading ? '...' : `₹${Number(data.totalFuelCost || 0).toLocaleString('en-IN')}`}
              icon={<Fuel className="w-5 h-5" />}
              badgeText="Fuel Ledger"
              colorScheme="blue"
            />
            <StatCard
              title="Maintenance & Repairs"
              value={loading ? '...' : `₹${Number(data.totalMaintenanceCost || 0).toLocaleString('en-IN')}`}
              icon={<Wrench className="w-5 h-5" />}
              badgeText="Service / Repair"
              colorScheme="amber"
            />
            <StatCard
              title="Combined Fleet Cost"
              value={loading ? '...' : `₹${Number(data.totalFleetExpense || 0).toLocaleString('en-IN')}`}
              icon={<IndianRupee className="w-5 h-5" />}
              badgeText={`${data.maintenanceLogs.length} Logs`}
              colorScheme="indigo"
            />
          </div>
          <ElevatedCard
            title="Fuel & Maintenance Cost Ledger"
            subtitle={`Fuel: ₹${Number(data.totalFuelCost || 0).toLocaleString('en-IN')} · Other Maintenance: ₹${Number(data.totalMaintenanceCost || 0).toLocaleString('en-IN')}`}
            action={
              <div className="flex items-center gap-2">
                <PillButton
                  variant="outline"
                  size="sm"
                  onClick={() => openCostModal(undefined, 'ALL_BUSES')}
                >
                  All Buses Entry
                </PillButton>
                <PillButton
                  variant="blue"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => openCostModal(undefined, 'SINGLE')}
                >
                  Add Cost
                </PillButton>
              </div>
            }
          >
            {data.maintenanceLogs.length === 0 ? (
              <div className="py-8 text-center space-y-2 text-xs text-slate-500">
                <Fuel className="w-8 h-8 text-slate-300 mx-auto" />
                <p>No fuel or maintenance costs recorded yet.</p>
                <p className="text-[11px] text-slate-400">
                  Click &quot;Fuel &amp; Maintenance Cost&quot; or &quot;Log Cost&quot; on any bus to record expenses.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs mt-1">
                {data.maintenanceLogs.map((log: any) => (
                  <div key={log._id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-slate-900">
                          {log.vehicleCode ? `${log.vehicleCode} · ` : ''}
                          {log.registrationNo}
                        </span>
                        <Badge variant={log.logType === 'FUEL' ? 'blue' : 'amber'} size="sm">
                          {log.logType}
                        </Badge>
                        {log.location && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                            <MapPin className="w-2.5 h-2.5" /> {log.location}
                          </span>
                        )}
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
      )}

      {activeSection === 'fleet' && (
        <div id="section-fleet" className="space-y-6">
          <ElevatedCard
            title="Fleet Buses & Routes"
            subtitle="Registered buses with auto-linked place & one-click fuel/maintenance logging"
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
                  <PillButton variant="outline" size="sm" onClick={openBusModal}>
                    Register First Bus
                  </PillButton>
                </div>
              ) : (
                <div className="space-y-3 mt-1">
                  {data.vehicles.map((v: any) => {
                    const place = resolveBusPlace(v, data.scheduledTrips, data.routes);
                    return (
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
                              {v.model || 'Campus Bus'}
                            </p>
                            <p className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3" /> Place: {place}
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

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70">
                          <select
                            value={v.status}
                            onChange={(e) => handleToggleBusStatus(v, e.target.value)}
                            className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700"
                          >
                            <option value="IDLE_CAMPUS">Ready at Campus</option>
                            <option value="EN_ROUTE">Active / Assigned</option>
                            <option value="MAINTENANCE">In Maintenance</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => openCostModal(v, 'SINGLE')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#078653] border border-[#A7F3D0] text-[11px] font-bold cursor-pointer"
                          >
                            <Fuel className="w-3 h-3" /> Log Fuel / Maint.
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : data.routes.length === 0 ? (
              <div className="py-10 text-center space-y-2 text-xs text-slate-500">
                <MapPin className="w-8 h-8 text-slate-300 mx-auto" />
                <p>No transport routes configured yet.</p>
                <PillButton variant="outline" size="sm" onClick={openRouteModal}>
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
      )}

      {/* Modal 1: Schedule Bus Trip (Supports Number of Buses + Multi-Bus Selection for Location) */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 w-full max-w-xl shadow-2xl border border-slate-200 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                {editingTripId ? 'Edit Scheduled Bus Trip' : 'Schedule Bus Trip'}
              </h3>
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            {data.vehicles.length === 0 ? (
              <div className="py-8 text-center space-y-3 text-xs text-slate-600">
                <Bus className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="font-bold text-slate-800">
                  No buses added in Fleet Buses &amp; Routes yet.
                </p>
                <p className="text-[11px] text-slate-500">
                  Add your fleet buses first so Schedule Bus Trip automatically displays how many buses are available and which bus(es) to schedule.
                </p>
                <PillButton
                  variant="green"
                  size="sm"
                  onClick={() => {
                    setShowScheduleModal(false);
                    openBusModal();
                  }}
                >
                  Add Bus First
                </PillButton>
              </div>
            ) : (
            <form onSubmit={handleSaveScheduledTrip} className="space-y-3.5 mt-4 text-xs">
              {/* Auto-detected Fleet Capacity Banner */}
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-emerald-900 inline-flex items-center gap-1.5">
                  <Bus className="w-4 h-4 text-emerald-700" />
                  Total Buses Available in Fleet: {data.vehicles.length} Bus{data.vehicles.length > 1 ? 'es' : ''}
                </span>
                <span className="text-[11px] font-bold text-emerald-700">
                  {scheduleForm.vehicleIds.length} Selected to Schedule
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    Place / Location (Pickup &amp; Drop Area) *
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
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    No. of Buses Used (Max {data.vehicles.length}) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={data.vehicles.length}
                    required
                    value={scheduleForm.busCount}
                    onChange={(e) => handleBusCountChange(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-black text-slate-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {data.routes.length > 0 && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Route Preset (Optional)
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

              {/* Multi-Bus Selection (Strictly registered fleet buses) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700">
                    Which Bus(es) Should Run for This Location? *
                  </label>
                  <span className="text-[10px] font-bold text-emerald-700">
                    {scheduleForm.vehicleIds.length} of {data.vehicles.length} buses selected
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 rounded-xl border border-slate-200 bg-slate-50/70">
                  {data.vehicles.map((v: any) => {
                    const checked = scheduleForm.vehicleIds.includes(v._id);
                    return (
                      <button
                        key={v._id}
                        type="button"
                        onClick={() => handleToggleBusInSchedule(v)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          checked
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-900 shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-black truncate">
                            {v.vehicleCode} · {v.registrationNo}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {v.driverName} · {resolveBusPlace(v, data.scheduledTrips, data.routes)}
                          </p>
                        </div>
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            checked ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300'
                          }`}
                        >
                          {checked && <CheckCircle2 className="w-3 h-3" />}
                        </span>
                      </button>
                    );
                  })}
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
                  {submitting ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                    </span>
                  ) : editingTripId ? (
                    'Update Trip Schedule'
                  ) : (
                    'Save Schedule Bus Trip'
                  )}
                </PillButton>
              </div>
            </form>
            )}
          </div>
        </div>
      )}

      {/* Modal 2: Fuel & Maintenance Cost Entry (Auto-loads Bus & Scheduled Place + All-Buses Mode) */}
      {showCostModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 w-full max-w-3xl shadow-2xl border border-slate-200 my-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Fuel &amp; Maintenance Cost Entry
                </h3>
                <p className="text-[11px] text-slate-500">
                  Automatically loads Bus details &amp; assigned Place/Location for every vehicle
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(null);
                      setCostModalMode('SINGLE');
                    }}
                    className={`px-3 py-1 rounded-full cursor-pointer ${
                      costModalMode === 'SINGLE' ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    Single Bus
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(null);
                      setCostModalMode('ALL_BUSES');
                    }}
                    className={`px-3 py-1 rounded-full cursor-pointer ${
                      costModalMode === 'ALL_BUSES' ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    All Buses ({data.vehicles.length})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCostModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {modalError && (
              <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            {data.vehicles.length === 0 ? (
              <div className="py-8 text-center space-y-3 text-xs text-slate-600">
                <p>No buses registered yet. Please add a bus first.</p>
                <PillButton
                  variant="green"
                  size="sm"
                  onClick={() => {
                    setShowCostModal(false);
                    openBusModal();
                  }}
                >
                  Add Bus Now
                </PillButton>
              </div>
            ) : costModalMode === 'ALL_BUSES' ? (
              <form onSubmit={handleSaveCostModal} className="space-y-4 mt-4 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-bold text-slate-600">
                    Enter Fuel &amp; Other Maintenance costs for each bus below:
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="font-bold text-slate-700">Entry Date:</label>
                    <input
                      type="date"
                      required
                      value={bulkDate}
                      onChange={(e) => setBulkDate(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto max-h-80 border border-slate-200 rounded-2xl">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 text-[10px] font-black uppercase text-slate-500 border-b border-slate-200 sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3">Bus &amp; Place (Auto-Loaded)</th>
                        <th className="py-2.5 px-2">Fuel Cost (₹)</th>
                        <th className="py-2.5 px-2">Fuel (L)</th>
                        <th className="py-2.5 px-2">Maint. Cost (₹)</th>
                        <th className="py-2.5 px-2">Maint. Type</th>
                        <th className="py-2.5 px-2">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bulkCostRows.map((row, idx) => (
                        <tr key={row.vehicleId} className="hover:bg-slate-50/60">
                          <td className="py-2.5 px-3 min-w-[180px]">
                            <p className="font-black text-slate-900">
                              {row.vehicleCode} · {row.registrationNo}
                            </p>
                            <p className="text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                              <MapPin className="w-2.5 h-2.5" /> {row.location}
                            </p>
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              step="any"
                              placeholder="0"
                              value={row.fuelCost}
                              onChange={(e) =>
                                setBulkCostRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, fuelCost: e.target.value } : r))
                                )
                              }
                              className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              step="any"
                              placeholder="0"
                              value={row.fuelLiters}
                              onChange={(e) =>
                                setBulkCostRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, fuelLiters: e.target.value } : r))
                                )
                              }
                              className="w-16 px-2 py-1.5 rounded-lg border border-slate-200"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={0}
                              step="any"
                              placeholder="0"
                              value={row.maintenanceCost}
                              onChange={(e) =>
                                setBulkCostRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, maintenanceCost: e.target.value } : r
                                  )
                                )
                              }
                              className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <select
                              value={row.maintenanceType}
                              onChange={(e) =>
                                setBulkCostRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx
                                      ? { ...r, maintenanceType: e.target.value as BulkCostRow['maintenanceType'] }
                                      : r
                                  )
                                )
                              }
                              className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                            >
                              <option value="SERVICE">Service</option>
                              <option value="REPAIR">Repair</option>
                              <option value="INSURANCE">Insurance</option>
                            </select>
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="text"
                              placeholder="Notes"
                              value={row.notes}
                              onChange={(e) =>
                                setBulkCostRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, notes: e.target.value } : r))
                                )
                              }
                              className="w-32 px-2 py-1.5 rounded-lg border border-slate-200"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <PillButton type="button" variant="outline" size="sm" onClick={() => setShowCostModal(false)}>
                    Cancel
                  </PillButton>
                  <PillButton type="submit" variant="blue" size="sm" disabled={submitting}>
                    {submitting ? 'Saving...' : 'Save All Bus Costs'}
                  </PillButton>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSaveCostModal} className="space-y-3.5 mt-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Select Bus *</label>
                  <select
                    required
                    value={maintForm.vehicleId}
                    onChange={(e) => {
                      const v = data.vehicles.find((vh: any) => vh._id === e.target.value);
                      const place = v ? resolveBusPlace(v, data.scheduledTrips, data.routes) : '';
                      setMaintForm({ ...maintForm, vehicleId: e.target.value, location: place });
                    }}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    {data.vehicles.map((v: any) => (
                      <option key={v._id} value={v._id}>
                        {v.vehicleCode} · {v.registrationNo} ({v.driverName})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Auto-loaded Bus & Place Summary Banner */}
                {selectedSingleVehicle && (
                  <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-500 block font-semibold">Bus &amp; Registration</span>
                      <span className="font-black text-slate-900">
                        {selectedSingleVehicle.vehicleCode} · {selectedSingleVehicle.registrationNo}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block font-semibold">Assigned Place / Location</span>
                      <span className="font-black text-emerald-800">{maintForm.location || 'Campus Depot'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block font-semibold">Driver Contact</span>
                      <span className="font-bold text-slate-800">
                        {selectedSingleVehicle.driverName} ({selectedSingleVehicle.driverPhone})
                      </span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Fuel Cost (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      placeholder="e.g. 4500"
                      value={maintForm.fuelCost}
                      onChange={(e) => setMaintForm({ ...maintForm, fuelCost: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Fuel Liters</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      placeholder="e.g. 45"
                      value={maintForm.fuelLiters}
                      onChange={(e) => setMaintForm({ ...maintForm, fuelLiters: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Other Maint. Cost (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      placeholder="e.g. 1800"
                      value={maintForm.maintenanceCost}
                      onChange={(e) => setMaintForm({ ...maintForm, maintenanceCost: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Maint. Category</label>
                    <select
                      value={maintForm.maintenanceType}
                      onChange={(e) =>
                        setMaintForm({
                          ...maintForm,
                          maintenanceType: e.target.value as 'SERVICE' | 'REPAIR' | 'INSURANCE',
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="SERVICE">Routine Service</option>
                      <option value="REPAIR">Repair Cost</option>
                      <option value="INSURANCE">Insurance / PUC</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Odometer (km)</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      placeholder="e.g. 42150"
                      value={maintForm.odometerKm}
                      onChange={(e) => setMaintForm({ ...maintForm, odometerKm: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Notes (Pump / Garage / Bill Ref)</label>
                  <input
                    type="text"
                    placeholder="e.g. HP Fuel Station / Brake pad service"
                    value={maintForm.notes}
                    onChange={(e) => setMaintForm({ ...maintForm, notes: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <PillButton type="button" variant="outline" size="sm" onClick={() => setShowCostModal(false)}>
                    Cancel
                  </PillButton>
                  <PillButton type="submit" variant="blue" size="sm" disabled={submitting}>
                    {submitting ? 'Saving...' : 'Save Fuel & Maint. Cost'}
                  </PillButton>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal 3: Register Fleet Bus */}
      {showBusModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Register Fleet Bus</h3>
              <button
                type="button"
                onClick={() => setShowBusModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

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
                  <label className="block font-bold text-slate-700 mb-1">Operating Place / Base</label>
                  <input
                    type="text"
                    placeholder="e.g. Madhapur"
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
                  {submitting ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Registering...
                    </span>
                  ) : (
                    'Register Bus'
                  )}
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
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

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

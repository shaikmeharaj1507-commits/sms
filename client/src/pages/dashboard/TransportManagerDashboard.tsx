import React, { useState, useEffect, useCallback } from 'react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { Bus, MapPin, Navigation, Wrench, Users, Play, CheckCircle2, AlertTriangle } from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const TransportManagerDashboard: React.FC = () => {
  const [data, setData] = useState<any>({
    activeRoutesCount: 0,
    totalVehiclesCount: 0,
    inTransitCount: 0,
    activeTripsCount: 0,
    allocatedStudentsCount: 0,
    routes: [],
    vehicles: [],
    todayTrips: [],
    maintenanceLogs: [],
  });
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [tripForm, setTripForm] = useState({
    routeId: '',
    vehicleId: '',
    direction: 'MORNING_PICKUP',
    currentStop: 'Main Pickup Point',
    notes: '',
  });
  const [maintForm, setMaintForm] = useState({
    vehicleId: '',
    logType: 'FUEL',
    cost: '',
    odometerKm: '',
    fuelLiters: '',
    notes: '',
  });

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 4000);
  };

  const fetchOverview = useCallback(async () => {
    try {
      const res = await API.get('/transport/dashboard');
      if (res.data?.data) {
        const d = res.data.data;
        setData(d);
        if (!tripForm.routeId && d.routes?.length > 0) {
          setTripForm((p) => ({ ...p, routeId: d.routes[0]._id }));
        }
        if (!tripForm.vehicleId && d.vehicles?.length > 0) {
          setTripForm((p) => ({ ...p, vehicleId: d.vehicles[0]._id }));
          setMaintForm((p) => ({ ...p, vehicleId: p.vehicleId || d.vehicles[0]._id }));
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

  const handleStartTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/transport/trips/start', tripForm);
      flash(res.data?.message || 'Live trip started.');
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Could not start trip.', 'error');
    }
  };

  const handleCheckpoint = async (tripId: string, status: string, currentStop: string) => {
    try {
      const res = await API.patch(`/transport/trips/${tripId}/checkpoint`, { status, currentStop });
      flash(res.data?.message || 'Trip checkpoint updated.');
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to update checkpoint.', 'error');
    }
  };

  const handleLogMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/transport/maintenance', maintForm);
      flash(res.data?.message || 'Maintenance/fuel log recorded.');
      setMaintForm((p) => ({ ...p, cost: '', odometerKm: '', fuelLiters: '', notes: '' }));
      await fetchOverview();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to save log.', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Transport &amp; Fleet Command</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">
          Live MongoDB bus trips, Day Scholar boarding checkpoints &amp; fleet fuel/maintenance ledger
        </p>
      </div>

      {msg && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold border ${
            msg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {msg.text}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard title="Active Routes" value={loading ? '...' : String(data.activeRoutesCount)} icon={<MapPin className="w-5 h-5" />} badgeText="Live" colorScheme="green" />
        <StatCard title="Fleet Vehicles" value={loading ? '...' : String(data.totalVehiclesCount)} icon={<Bus className="w-5 h-5" />} badgeText={`${data.inTransitCount || 0} En Route`} colorScheme="blue" />
        <StatCard title="Today Active Trips" value={loading ? '...' : String(data.activeTripsCount)} icon={<Navigation className="w-5 h-5" />} badgeText="Real-time" colorScheme="indigo" />
        <StatCard title="Day Scholar Riders" value={loading ? '...' : String(data.allocatedStudentsCount)} icon={<Users className="w-5 h-5" />} badgeText="Assigned" colorScheme="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-6">
          <ElevatedCard title="Start Live Bus Trip" subtitle="Dispatches real-time SSE alerts to assigned Day Scholars & Parents">
            {data.routes.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No transport routes registered yet. Create a route in Fleet &amp; Routes first.</p>
            ) : (
              <form onSubmit={handleStartTrip} className="space-y-3 text-xs mt-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Route</label>
                  <select
                    value={tripForm.routeId}
                    onChange={(e) => setTripForm({ ...tripForm, routeId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    {data.routes.map((r: any) => (
                      <option key={r._id} value={r._id}>
                        {r.routeName} ({r.vehicleNo})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Vehicle</label>
                    <select
                      value={tripForm.vehicleId}
                      onChange={(e) => setTripForm({ ...tripForm, vehicleId: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="">Auto from Route</option>
                      {data.vehicles.map((v: any) => (
                        <option key={v._id} value={v._id}>
                          {v.vehicleCode} • {v.registrationNo}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Direction</label>
                    <select
                      value={tripForm.direction}
                      onChange={(e) => setTripForm({ ...tripForm, direction: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="MORNING_PICKUP">Morning Pickup</option>
                      <option value="EVENING_DROP">Evening Drop</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Starting Stop</label>
                  <input
                    type="text"
                    value={tripForm.currentStop}
                    onChange={(e) => setTripForm({ ...tripForm, currentStop: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <PillButton type="submit" variant="green" size="md" className="w-full" icon={<Play className="w-4 h-4" />}>
                  Start Trip &amp; Notify Riders
                </PillButton>
              </form>
            )}
          </ElevatedCard>

          <ElevatedCard title="Record Fuel / Maintenance Log" subtitle="Persists real fleet service & fuel expenses">
            {data.vehicles.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No vehicles registered in MongoDB yet.</p>
            ) : (
              <form onSubmit={handleLogMaintenance} className="space-y-3 text-xs mt-2">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Vehicle</label>
                    <select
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
                    <label className="block font-bold text-slate-700 mb-1">Type</label>
                    <select
                      value={maintForm.logType}
                      onChange={(e) => setMaintForm({ ...maintForm, logType: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="FUEL">Fuel Fill</option>
                      <option value="SERVICE">Routine Service</option>
                      <option value="REPAIR">Repair</option>
                      <option value="INSURANCE">Insurance / PUC</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    required
                    placeholder="Cost ₹"
                    value={maintForm.cost}
                    onChange={(e) => setMaintForm({ ...maintForm, cost: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200"
                  />
                  <input
                    type="number"
                    placeholder="Odometer km"
                    value={maintForm.odometerKm}
                    onChange={(e) => setMaintForm({ ...maintForm, odometerKm: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200"
                  />
                  <input
                    type="number"
                    placeholder="Fuel (L)"
                    value={maintForm.fuelLiters}
                    onChange={(e) => setMaintForm({ ...maintForm, fuelLiters: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Notes (pump/garage details)"
                  value={maintForm.notes}
                  onChange={(e) => setMaintForm({ ...maintForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
                <PillButton type="submit" variant="blue" size="md" className="w-full" icon={<Wrench className="w-4 h-4" />}>
                  Save Fleet Log
                </PillButton>
              </form>
            )}
          </ElevatedCard>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <ElevatedCard title="Today's Live Bus Trips" subtitle="Real-time operational checkpoints synced with Parent & Student portals">
            {data.todayTrips.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500">
                No bus trips started today. Launch a live trip on the left to begin tracking.
              </div>
            ) : (
              <div className="space-y-3 mt-2">
                {data.todayTrips.map((trip: any) => (
                  <div key={trip._id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-black text-slate-900 text-sm">
                          {trip.routeName} • {trip.vehicleNo}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {trip.direction.replace('_', ' ')} • Current Stop: <strong>{trip.currentStop}</strong> • Driver: {trip.driverName || 'Assigned'}
                        </p>
                      </div>
                      <Badge variant={trip.status === 'COMPLETED' ? 'green' : trip.status === 'DELAYED' ? 'amber' : 'blue'}>
                        {trip.status}
                      </Badge>
                    </div>
                    {trip.status !== 'COMPLETED' && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleCheckpoint(trip._id, 'IN_TRANSIT', trip.currentStop)}
                          className="px-3 py-1.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-800 font-bold cursor-pointer"
                        >
                          Mark In Transit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCheckpoint(trip._id, 'DELAYED', `${trip.currentStop} (Delayed)`)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 font-bold cursor-pointer"
                        >
                          <AlertTriangle className="w-3 h-3" /> Flag Delay
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCheckpoint(trip._id, 'COMPLETED', 'Campus / Final Stop')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Complete Trip
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </ElevatedCard>

          <ElevatedCard title="Recent Maintenance & Fuel Entries" subtitle="Live expenses recorded against fleet vehicles">
            {data.maintenanceLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No fuel or service logs recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs mt-2">
                {data.maintenanceLogs.map((log: any) => (
                  <div key={log._id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">
                        {log.registrationNo} • {log.logType}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {log.serviceDate} {log.notes ? `• ${log.notes}` : ''}
                      </p>
                    </div>
                    <span className="font-black text-slate-900">₹{Number(log.cost || 0).toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            )}
          </ElevatedCard>
        </div>
      </div>
    </div>
  );
};

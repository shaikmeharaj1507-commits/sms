import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Bus,
  Navigation,
  Phone,
  Fuel,
  Clock,
  Plus,
  X,
  Loader2,
  Trash2
} from 'lucide-react';
import API from '../../services/api';

export const VehicleTrackingPage: React.FC = () => {
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [telemetryVehicle, setTelemetryVehicle] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    registrationNo: '',
    model: '',
    driverName: '',
    driverPhone: '',
    routeName: '',
    fuelLevel: '100%',
    status: 'IDLE_CAMPUS',
    location: 'Campus Depot',
  });

  const [telemetryForm, setTelemetryForm] = useState({
    location: '',
    currentSpeed: '',
    fuelLevel: '',
    status: 'EN_ROUTE',
  });

  const fetchVehicles = async () => {
    setLoading(true);
    try {
      const res = await API.get('/transport/vehicles');
      setVehicles(res.data?.data || res.data?.vehicles || []);
    } catch (err) {
      console.error('Error loading vehicles:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVehicles();
  }, []);

  const handleRegisterVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await API.post('/transport/vehicles', form);
      setForm({
        registrationNo: '',
        model: '',
        driverName: '',
        driverPhone: '',
        routeName: '',
        fuelLevel: '100%',
        status: 'IDLE_CAMPUS',
        location: 'Campus Depot',
      });
      setShowAddModal(false);
      fetchVehicles();
    } catch (err) {
      console.error('Error registering vehicle:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenTelemetry = (v: any) => {
    setTelemetryVehicle(v);
    setTelemetryForm({
      location: v.location || '',
      currentSpeed: v.currentSpeed || '0 km/h',
      fuelLevel: v.fuelLevel || '100%',
      status: v.status || 'EN_ROUTE',
    });
  };

  const handleUpdateTelemetry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!telemetryVehicle) return;
    setSubmitting(true);
    try {
      await API.put(`/transport/vehicles/${telemetryVehicle._id}`, telemetryForm);
      setTelemetryVehicle(null);
      fetchVehicles();
    } catch (err) {
      console.error('Failed to update telemetry:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteVehicle = async (id: string) => {
    if (!window.confirm('Remove this vehicle from fleet registry?')) return;
    try {
      await API.delete(`/transport/vehicles/${id}`);
      fetchVehicles();
    } catch (err) {
      console.error('Error deleting vehicle:', err);
    }
  };

  const inTransitCount = vehicles.filter((v) => v.status === 'EN_ROUTE').length;
  const maintenanceCount = vehicles.filter((v) => v.status === 'MAINTENANCE').length;
  const depotCount = vehicles.filter((v) => v.status === 'IDLE_CAMPUS').length;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Fleet Tracking & Vehicle Operations</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Real-time GPS status, driver telemetry, fleet fuel monitors, and safety compliance
          </p>
        </div>

        <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setShowAddModal(true)}>
          Register Vehicle
        </PillButton>
      </div>

      {/* Live Fleet KPI Banner */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Active Fleet Size</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{vehicles.length} Vehicles</p>
          <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 block">Registered in Fleet</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Vehicles In Transit</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">{inTransitCount} Buses</p>
          <span className="text-[11px] font-semibold text-slate-400 mt-0.5 block">Currently on route</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">At Campus Depot</span>
          <p className="text-2xl font-black text-[#078653] mt-1">{depotCount} Vehicles</p>
          <span className="text-[11px] font-semibold text-slate-500 mt-0.5 block">Standby / parked</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Under Maintenance</span>
          <p className="text-2xl font-black text-amber-600 mt-1">{maintenanceCount} Vehicles</p>
          <span className="text-[11px] font-semibold text-amber-600 mt-0.5 block">Service inspection</span>
        </ElevatedCard>
      </div>

      {/* Vehicle Cards Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Loading fleet registry...
        </div>
      ) : vehicles.length === 0 ? (
        <ElevatedCard hoverable={false} className="py-12 text-center space-y-2 text-slate-500">
          <Bus className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-xs font-bold text-slate-700">No fleet vehicles registered yet.</p>
          <p className="text-[11px] text-slate-400">Click &quot;Register Vehicle&quot; above to add campus buses and driver telemetry.</p>
        </ElevatedCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {vehicles.map((v) => (
            <ElevatedCard key={v._id} hoverable className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-[#292D32] text-white flex items-center justify-center font-black shadow-sm">
                      <Bus className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900">{v.vehicleCode} — {v.registrationNo}</h3>
                      <p className="text-xs text-slate-500">{v.model}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant={v.status === 'EN_ROUTE' ? 'green' : v.status === 'IDLE_CAMPUS' ? 'blue' : 'amber'}>
                      {v.status === 'EN_ROUTE' ? 'In Transit' : v.status === 'IDLE_CAMPUS' ? 'At Depot' : 'Maintenance'}
                    </Badge>
                    <button onClick={() => handleDeleteVehicle(v._id)} className="p-1 text-slate-300 hover:text-rose-600" title="Remove Vehicle">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Real-time Status */}
                <div className="py-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Navigation className="w-4 h-4 text-emerald-600" /> Assigned Route:
                    </span>
                    <span className="font-bold text-slate-800">{v.routeName}</span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Clock className="w-4 h-4 text-[#078653]" /> Current Location:
                    </span>
                    <span className="font-bold text-slate-800">{v.location} ({v.currentSpeed})</span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Fuel className="w-4 h-4 text-amber-600" /> Fuel Tank Level:
                    </span>
                    <span className="font-bold text-slate-800">{v.fuelLevel}</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-slate-800">{v.driverName}</p>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Phone className="w-3 h-3 text-slate-400" /> {v.driverPhone}
                  </p>
                </div>

                <PillButton variant="outline" size="sm" onClick={() => handleOpenTelemetry(v)}>
                  Update Telemetry
                </PillButton>
              </div>
            </ElevatedCard>
          ))}
        </div>
      )}

      {/* Register Vehicle Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Register Fleet Vehicle</h3>
              <button onClick={() => setShowAddModal(false)} className="p-1 text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleRegisterVehicle} className="space-y-3 text-xs mt-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Registration Number *</label>
                <input type="text" required placeholder="e.g. DL-01-EA-4412" value={form.registrationNo} onChange={(e) => setForm({ ...form, registrationNo: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Bus Model / Capacity</label>
                <input type="text" placeholder="e.g. Tata Starbus 42-Seater" value={form.model} onChange={(e) => setForm({ ...routeFormCompat(form), model: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Driver Name *</label>
                  <input type="text" required value={form.driverName} onChange={(e) => setForm({ ...form, driverName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Driver Phone *</label>
                  <input type="text" required value={form.driverPhone} onChange={(e) => setForm({ ...form, driverPhone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Assigned Route Name</label>
                <input type="text" placeholder="e.g. Route 4" value={form.routeName} onChange={(e) => setForm({ ...form, routeName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAddModal(false)}>Cancel</PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>{submitting ? 'Saving...' : 'Register Vehicle'}</PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Telemetry Modal */}
      {telemetryVehicle && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Update Telemetry ({telemetryVehicle.vehicleCode})</h3>
              <button onClick={() => setTelemetryVehicle(null)} className="p-1 text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleUpdateTelemetry} className="space-y-3 text-xs mt-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Current Location</label>
                <input type="text" value={telemetryForm.location} onChange={(e) => setTelemetryForm({ ...telemetryForm, location: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Speed</label>
                  <input type="text" value={telemetryForm.currentSpeed} onChange={(e) => setTelemetryForm({ ...telemetryForm, currentSpeed: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Fuel Level</label>
                  <input type="text" value={telemetryForm.fuelLevel} onChange={(e) => setTelemetryForm({ ...telemetryForm, fuelLevel: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Operational Status</label>
                <select value={telemetryForm.status} onChange={(e) => setTelemetryForm({ ...telemetryForm, status: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option value="EN_ROUTE">In Transit</option>
                  <option value="IDLE_CAMPUS">At Campus Depot</option>
                  <option value="MAINTENANCE">Maintenance</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setTelemetryVehicle(null)}>Cancel</PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submitting}>{submitting ? 'Saving...' : 'Update Telemetry'}</PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

function routeFormCompat<T>(f: T): T {
  return f;
}

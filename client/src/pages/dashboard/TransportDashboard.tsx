import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { PillButton } from '../../components/ui/PillButton';
import { Bus, Users, MapPin, ShieldCheck, ArrowRight, Sparkles } from 'lucide-react';
import API from '../../services/api';

export const TransportDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>({
    activeRoutesCount: 0,
    totalVehiclesCount: 0,
    maintenanceCount: 0,
    allocatedStudentsCount: 0,
    routes: [],
  });

  useEffect(() => {
    const fetchDash = async () => {
      setLoading(true);
      try {
        const res = await API.get('/transport/dashboard');
        if (res.data?.data) setData(res.data.data);
      } catch (err) {
        console.error('Error loading transport dashboard:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDash();
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900">Transport & Vehicle Management Desk</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              <Sparkles className="w-3 h-3 text-emerald-600" /> Live
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">Real-time bus routes, vehicle telemetry, and Day Scholar allocations</p>
        </div>

        <div className="flex items-center gap-2">
          <PillButton variant="outline" size="sm" onClick={() => navigate('/transport/vehicles')}>
            Fleet Telemetry
          </PillButton>
          <PillButton variant="green" size="sm" onClick={() => navigate('/transport/routes')}>
            Manage Routes
          </PillButton>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Active Routes"
          value={loading ? '...' : `${data.activeRoutesCount} Routes`}
          icon={<MapPin className="w-6 h-6" />}
          colorScheme="green"
        />
        <StatCard
          title="Total Vehicles"
          value={loading ? '...' : `${data.totalVehiclesCount} Vehicles`}
          icon={<Bus className="w-6 h-6" />}
          colorScheme="blue"
        />
        <StatCard
          title="Day Scholar Commuters"
          value={loading ? '...' : `${data.allocatedStudentsCount} Students`}
          icon={<Users className="w-6 h-6" />}
          colorScheme="indigo"
        />
        <StatCard
          title="Vehicle Maintenance"
          value={loading ? '...' : data.maintenanceCount > 0 ? `${data.maintenanceCount} In Service` : 'All Clear'}
          icon={<ShieldCheck className="w-6 h-6" />}
          colorScheme="amber"
        />
      </div>

      <ElevatedCard
        title="Bus Route Assignments"
        subtitle="Active transport routes loaded from database"
        action={
          <PillButton variant="ghost" size="sm" icon={<ArrowRight className="w-3.5 h-3.5" />} onClick={() => navigate('/transport/routes')}>
            Open Fleet Manager
          </PillButton>
        }
      >
        {data.routes && data.routes.length > 0 ? (
          <div className="space-y-3">
            {data.routes.slice(0, 5).map((r: any) => (
              <div key={r._id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-slate-900">{r.routeName}</p>
                  <p className="text-[11px] text-slate-500">Driver: {r.driver} ({r.phone}) • Vehicle: {r.vehicleNo}</p>
                </div>
                <span className="font-bold text-emerald-700">Pickup: {r.morningPickup}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 py-6 text-center">No transport routes registered yet. Click &quot;Manage Routes&quot; to add bus lines.</p>
        )}
      </ElevatedCard>
    </div>
  );
};

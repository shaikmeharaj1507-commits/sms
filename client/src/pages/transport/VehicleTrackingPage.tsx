import React, { useState } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Bus,
  Navigation,
  Phone,
  Fuel,
  Clock,
  Plus
} from 'lucide-react';

export const VehicleTrackingPage: React.FC = () => {
  const [vehicles] = useState([
    { id: 'BUS-01', registrationNo: 'DL-01-EA-4412', model: 'Tata Starbus 42-Seater', driverName: 'Sukhvinder Singh', driverPhone: '+91 98102 33445', routeName: 'Route 4: South Delhi Express', currentSpeed: '32 km/h', location: 'Near AIIMS Flyover', fuelLevel: '78%', status: 'EN_ROUTE', lastService: '2026-10-12' },
    { id: 'BUS-02', registrationNo: 'DL-01-EA-4413', model: 'Ashok Leyland Sunshine 50-Seater', driverName: 'Rajendra Prasad', driverPhone: '+91 98102 33446', routeName: 'Route 2: Noida Sector 62 Link', currentSpeed: '0 km/h', location: 'Gate 2 Depot, Campus', fuelLevel: '92%', status: 'IDLE_CAMPUS', lastService: '2026-10-20' },
    { id: 'BUS-03', registrationNo: 'DL-01-EA-4414', model: 'Tata Starbus 32-Seater', driverName: 'Mohd. Salim', driverPhone: '+91 98102 33447', routeName: 'Route 7: Gurgaon Cyber City', currentSpeed: '45 km/h', location: 'NH-48 Mahipalpur', fuelLevel: '64%', status: 'EN_ROUTE', lastService: '2026-09-28' },
    { id: 'BUS-04', registrationNo: 'DL-01-EA-4415', model: 'Force Traveller 26-Seater', driverName: 'Kishan Lal', driverPhone: '+91 98102 33448', routeName: 'Faculty Shuttle - Dwarka', currentSpeed: '0 km/h', location: 'Service Center, Okhla', fuelLevel: '40%', status: 'MAINTENANCE', lastService: '2026-11-01' },
  ]);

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

        <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />}>
          Register Vehicle
        </PillButton>
      </div>

      {/* Fleet KPI Banner */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Active Fleet Size</span>
          <p className="text-2xl font-black text-slate-900 mt-1">12 Buses</p>
          <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 block">100% Fitness Certified</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Vehicles In Transit</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">2 Buses</p>
          <span className="text-[11px] font-semibold text-slate-400 mt-0.5 block">Afternoon route trip</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">GPS Ping Latency</span>
          <p className="text-2xl font-black text-blue-600 mt-1">&lt; 1.4 sec</p>
          <span className="text-[11px] font-semibold text-slate-500 mt-0.5 block">All sensors online</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Under Maintenance</span>
          <p className="text-2xl font-black text-amber-600 mt-1">1 Vehicle</p>
          <span className="text-[11px] font-semibold text-amber-600 mt-0.5 block">Scheduled brake inspection</span>
        </ElevatedCard>
      </div>

      {/* Vehicle Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {vehicles.map((v) => (
          <ElevatedCard key={v.id} hoverable className="p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-blue-600 text-white flex items-center justify-center font-black shadow-sm">
                    <Bus className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900">{v.id} — {v.registrationNo}</h3>
                    <p className="text-xs text-slate-500">{v.model}</p>
                  </div>
                </div>

                <Badge variant={v.status === 'EN_ROUTE' ? 'green' : v.status === 'IDLE_CAMPUS' ? 'blue' : 'amber'}>
                  {v.status === 'EN_ROUTE' ? 'In Transit' : v.status === 'IDLE_CAMPUS' ? 'At Depot' : 'Maintenance'}
                </Badge>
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
                    <Clock className="w-4 h-4 text-blue-600" /> Current Location:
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

              <PillButton variant="outline" size="sm">
                Live Telemetry
              </PillButton>
            </div>
          </ElevatedCard>
        ))}
      </div>
    </div>
  );
};

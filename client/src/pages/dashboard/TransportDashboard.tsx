import React from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { Bus, Users, MapPin, ShieldCheck } from 'lucide-react';

export const TransportDashboard: React.FC = () => (
  <div className="space-y-8">
    <h1 className="text-2xl font-black text-slate-900">Transport & Vehicle Management Desk</h1>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      <StatCard title="Active Routes" value="12 Routes" icon={<MapPin className="w-6 h-6" />} colorScheme="green" />
      <StatCard title="Total Buses" value="18 Vehicles" icon={<Bus className="w-6 h-6" />} colorScheme="blue" />
      <StatCard title="Allocated Students" value="840 Students" icon={<Users className="w-6 h-6" />} colorScheme="indigo" />
      <StatCard title="Vehicle Maintenance" value="All Clear" icon={<ShieldCheck className="w-6 h-6" />} colorScheme="amber" />
    </div>
    <ElevatedCard title="Bus Route Assignments" subtitle="Active transport routes and stop allocations">
      <p className="text-xs text-slate-500">Route 4 (City Center to Campus) - Driver: Ramesh Kumar (Bus #04)</p>
    </ElevatedCard>
  </div>
);

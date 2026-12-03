import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { Building2, ShieldAlert, IndianRupee, Activity, Sparkles } from 'lucide-react';
import API from '../../services/api';

export const SuperAdminDashboard: React.FC = () => {
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [studentCount, setStudentCount] = useState<number>(0);
  const [teacherCount, setTeacherCount] = useState<number>(0);
  const [criticalAlertsCount, setCriticalAlertsCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchPlatformData = async () => {
      setLoading(true);
      try {
        const [instRes, stuRes, tchRes, dashRes] = await Promise.allSettled([
          API.get('/institutions'),
          API.get('/students'),
          API.get('/teachers'),
          API.get('/admin/dashboard'),
        ]);

        if (instRes.status === 'fulfilled') {
          setInstitutions(instRes.value.data.institutions || []);
        }
        if (stuRes.status === 'fulfilled') {
          setStudentCount(stuRes.value.data.count || stuRes.value.data.students?.length || 0);
        }
        if (tchRes.status === 'fulfilled') {
          setTeacherCount(tchRes.value.data.count || tchRes.value.data.teachers?.length || 0);
        }
        if (dashRes.status === 'fulfilled' && dashRes.value.data?.data?.stats) {
          const stats = dashRes.value.data.data.stats;
          setCriticalAlertsCount(stats.criticalAlertsCount ?? stats.activeComplaints ?? 0);
        }
      } catch (err) {
        console.error('Error loading platform data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPlatformData();
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Super Admin Platform Control</h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              <Sparkles className="w-3 h-3 text-emerald-600" /> Operational
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">Multi-Tenant SaaS Overview • Platform Health: 100% Operational</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Active Institutions"
          value={loading ? '...' : String(institutions.length)}
          icon={<Building2 className="w-6 h-6" />}
          colorScheme="blue"
        />
        <StatCard
          title="Total Platform Students"
          value={loading ? '...' : String(studentCount)}
          icon={<Activity className="w-6 h-6" />}
          colorScheme="green"
        />
        <StatCard
          title="Total Faculty"
          value={loading ? '...' : String(teacherCount)}
          icon={<IndianRupee className="w-6 h-6" />}
          colorScheme="indigo"
        />
        <StatCard
          title="Open Alerts"
          value={loading ? '...' : `${criticalAlertsCount} Active`}
          icon={<ShieldAlert className="w-6 h-6" />}
          badgeText={criticalAlertsCount > 0 ? 'Action Needed' : 'Healthy'}
          colorScheme="amber"
        />
      </div>

      <ElevatedCard title="Registered Institutions" subtitle="Tenant subscriptions and status">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 uppercase font-bold py-2">
                <th className="py-2">Code</th>
                <th className="py-2">Institution Name</th>
                <th className="py-2">Type</th>
                <th className="py-2">Contact Email</th>
                <th className="py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {institutions.length > 0 ? (
                institutions.map((inst) => (
                  <tr key={inst._id}>
                    <td className="py-3 font-bold text-slate-900">{inst.code}</td>
                    <td className="py-3 font-semibold">{inst.name}</td>
                    <td className="py-3">{inst.type || 'School'}</td>
                    <td className="py-3 text-slate-500">{inst.email || 'N/A'}</td>
                    <td className="py-3 text-right">
                      <Badge variant={inst.isActive !== false ? 'green' : 'amber'}>
                        {inst.isActive !== false ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-slate-500">
                    {loading ? 'Loading institutions...' : 'No institutions registered in database yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </ElevatedCard>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Home,
  Users,
  CheckSquare,
  AlertCircle,
  CalendarCheck,
  Building2,
  FileSpreadsheet,
  Phone,
  Utensils,
  Loader2
} from 'lucide-react';
import API from '../../services/api';

export const AdminHostelOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalBeds: 0,
    occupiedBeds: 0,
    vacantBeds: 0,
    activeResidents: 0,
    occupancyRate: '0%',
  });
  const [blocks, setBlocks] = useState<any[]>([]);

  useEffect(() => {
    const fetchHostelData = async () => {
      setLoading(true);
      try {
        const [dashRes, roomsRes] = await Promise.allSettled([
          API.get('/hostel/dashboard'),
          API.get('/hostel/rooms'),
        ]);

        if (dashRes.status === 'fulfilled' && dashRes.value.data?.stats) {
          const d = dashRes.value.data.stats;
          setStats({
            totalBeds: d.totalBeds || 0,
            occupiedBeds: d.occupiedBeds || 0,
            vacantBeds: d.vacantBeds || 0,
            activeResidents: d.totalResidents || d.occupiedBeds || 0,
            occupancyRate: `${d.occupancyRate || 0}%`,
          });
        }

        if (roomsRes.status === 'fulfilled') {
          const rooms: any[] = roomsRes.value.data?.data || roomsRes.value.data?.rooms || [];
          const blockMap: Record<string, any> = {};
          rooms.forEach((rm) => {
            const bName = rm.blockName || 'Campus Hostel Block';
            if (!blockMap[bName]) {
              blockMap[bName] = {
                id: bName,
                name: bName,
                warden: rm.wardenName || 'Assigned Warden',
                phone: rm.wardenPhone || 'N/A',
                totalRooms: 0,
                totalBeds: 0,
                occupied: 0,
                vacant: 0,
                status: 'Normal',
              };
            }
            blockMap[bName].totalRooms += 1;
            blockMap[bName].totalBeds += rm.capacity || 0;
            blockMap[bName].occupied += rm.occupied || 0;
            blockMap[bName].vacant = Math.max(0, blockMap[bName].totalBeds - blockMap[bName].occupied);
          });
          setBlocks(Object.values(blockMap));
        }
      } catch (err) {
        console.error('Error fetching hostel overview:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchHostelData();
  }, []);

  const exportHostelCSV = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Block Name,Warden,Phone,Total Beds,Occupied,Vacant,Occupancy %\n' +
      blocks
        .map(
          (b) =>
            `"${b.name}","${b.warden}","${b.phone}",${b.totalBeds},${b.occupied},${b.vacant},"${
              b.totalBeds > 0 ? Math.round((b.occupied / b.totalBeds) * 100) : 0
            }%"`
        )
        .join('\n');
    const encoded = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encoded);
    link.setAttribute('download', 'Hostel_Residency_Summary.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Hostel Overview</h1>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Residential hall administration, bed capacities, warden duty contacts, and mess meal monitoring
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PillButton variant="outline" size="sm" icon={<FileSpreadsheet className="w-4 h-4" />} onClick={exportHostelCSV}>
            Export Residency Report
          </PillButton>
          <PillButton variant="outline" size="sm" icon={<Home className="w-4 h-4" />} onClick={() => navigate('/hostel/rooms')}>
            Rooms & Blocks
          </PillButton>
          <PillButton variant="green" size="sm" icon={<Users className="w-4 h-4" />} onClick={() => navigate('/hostel/students')}>
            Hostel Students
          </PillButton>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Bed Capacity</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{stats.totalBeds}</h3>
              <span className="text-[11px] font-semibold text-slate-500 mt-0.5 inline-block">Across {blocks.length} Campus Blocks</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <Building2 className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Residents</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{stats.activeResidents}</h3>
              <span className="text-[11px] font-semibold text-[#078653] mt-0.5 inline-block">
                {stats.occupancyRate} Occupancy
              </span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] flex items-center justify-center text-[#078653]">
              <Users className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Available Beds</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{stats.vacantBeds}</h3>
              <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 inline-block">Ready for Allocation</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <Home className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Hostel Blocks</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{blocks.length} Blocks</h3>
              <span className="text-[11px] font-semibold text-[#292D32] mt-0.5 inline-block">Live Registry</span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#F1F5F9] flex items-center justify-center text-[#292D32]">
              <CalendarCheck className="w-6 h-6" />
            </div>
          </div>
        </ElevatedCard>
      </div>

      {/* Hostel Blocks Roster */}
      <ElevatedCard title="Residential Hall Blocks & Capacity" subtitle="Status and contact roster aggregated from database rooms">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> Loading hostel blocks...
          </div>
        ) : blocks.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No hostel rooms or blocks registered in database yet. Open &quot;Rooms &amp; Blocks&quot; to add hostel rooms.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/50">
                  <th className="py-3 px-4 rounded-l-xl">Block Name</th>
                  <th className="py-3 px-4">Warden on Duty</th>
                  <th className="py-3 px-4">Contact Phone</th>
                  <th className="py-3 px-4 text-center">Beds Occupied</th>
                  <th className="py-3 px-4 text-center">Vacant Beds</th>
                  <th className="py-3 px-4 text-right rounded-r-xl">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {blocks.map((blk) => (
                  <tr key={blk.id} className="hover:bg-slate-50/80 transition-all">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{blk.name}</td>
                    <td className="py-3.5 px-4 text-slate-700 font-semibold">{blk.warden}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-emerald-600" />
                        {blk.phone}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-slate-900">
                      {blk.occupied} / {blk.totalBeds}
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-emerald-700">{blk.vacant} Vacant</td>
                    <td className="py-3.5 px-4 text-right">
                      <Badge variant="green">{blk.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <button
          onClick={() => navigate('/hostel/attendance')}
          className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-emerald-500/50 hover:shadow-md transition-all text-left group"
        >
          <CheckSquare className="w-5 h-5 text-emerald-600 mb-2 group-hover:scale-110 transition-transform" />
          <h4 className="text-xs font-bold text-slate-900">Night Attendance</h4>
          <p className="text-[11px] text-slate-500 mt-0.5">Biometric & roll call check</p>
        </button>

        <button
          onClick={() => navigate('/hostel/outpass')}
          className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-[#078653]/50 hover:shadow-md transition-all text-left group"
        >
          <CalendarCheck className="w-5 h-5 text-[#078653] mb-2 group-hover:scale-110 transition-transform" />
          <h4 className="text-xs font-bold text-slate-900">Leave & Outpass</h4>
          <p className="text-[11px] text-slate-500 mt-0.5">Parent-verified gate passes</p>
        </button>

        <button
          onClick={() => navigate('/hostel/mess')}
          className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-amber-500/50 hover:shadow-md transition-all text-left group"
        >
          <Utensils className="w-5 h-5 text-amber-600 mb-2 group-hover:scale-110 transition-transform" />
          <h4 className="text-xs font-bold text-slate-900">Mess & Dining</h4>
          <p className="text-[11px] text-slate-500 mt-0.5">Weekly meal schedule</p>
        </button>

        <button
          onClick={() => navigate('/hostel/complaints')}
          className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-[#292D32]/50 hover:shadow-md transition-all text-left group"
        >
          <AlertCircle className="w-5 h-5 text-[#292D32] mb-2 group-hover:scale-110 transition-transform" />
          <h4 className="text-xs font-bold text-slate-900">Hostel Maintenance</h4>
          <p className="text-[11px] text-slate-500 mt-0.5">Room & electrical repairs</p>
        </button>
      </div>
    </div>
  );
};

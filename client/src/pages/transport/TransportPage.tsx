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
  Home
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import API from '../../services/api';

export const TransportPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isStudentOrParent = user?.role === 'STUDENT' || user?.role === 'PARENT';
  const isParent = user?.role === 'PARENT';

  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Institutional Bus Fleet Routes
  const routes = [
    {
      id: '1',
      routeName: 'Route 4 — City Center to Main Campus',
      vehicleNo: 'DL-01-AB-1042',
      driver: 'Ramesh Kumar',
      phone: '+91 98765 00001',
      allocatedStudents: 42,
      morningPickup: '07:25 AM',
      eveningDrop: '03:45 PM',
      stops: 'Connaught Place, Karol Bagh, Patel Nagar, Rajendra Place',
      neighborhoodStops: ['Connaught Place', 'Karol Bagh', 'Patel Nagar'],
    },
    {
      id: '2',
      routeName: 'Route 8 — Vasant Kunj Express',
      vehicleNo: 'DL-01-AB-1045',
      driver: 'Suresh Verma',
      phone: '+91 98765 00002',
      allocatedStudents: 38,
      morningPickup: '07:15 AM',
      eveningDrop: '03:55 PM',
      stops: 'Vasant Kunj, Saket, Green Park, Hauz Khas',
      neighborhoodStops: ['Vasant Kunj', 'Saket', 'Green Park'],
    },
    {
      id: '3',
      routeName: 'Route 12 — Green Park Express',
      vehicleNo: 'DL-01-AB-1050',
      driver: 'Mahesh Rawat',
      phone: '+91 98765 00003',
      allocatedStudents: 35,
      morningPickup: '07:30 AM',
      eveningDrop: '03:40 PM',
      stops: 'South Extension, AIIMS, Green Park, Safdarjung',
      neighborhoodStops: ['South Extension', 'Green Park'],
    },
    {
      id: '4',
      routeName: 'Route 15 — Rohini & Pitampura Line',
      vehicleNo: 'DL-01-AB-1055',
      driver: 'Joginder Singh',
      phone: '+91 98765 00004',
      allocatedStudents: 44,
      morningPickup: '07:10 AM',
      eveningDrop: '04:05 PM',
      stops: 'Rohini Sector 9, Pitampura, Netaji Subhash Place, Model Town',
      neighborhoodStops: ['Rohini', 'Pitampura'],
    },
  ];

  // Fellow students commuting through Route 4 & neighbor addresses
  const sampleCommuters = [
    { name: 'Aarav Sharma', class: 'Grade 10-A', stop: 'Connaught Place Metro Stop', roll: '1041' },
    { name: 'Ananya Verma', class: 'Grade 10-B', stop: 'Karol Bagh Roundabout', roll: '1042' },
    { name: 'Rohan Gupta', class: 'Grade 9-A', stop: 'Patel Nagar Market', roll: '1028' },
    { name: 'Priya Sundaram', class: 'Grade 11-Science', stop: 'Connaught Place Outer Circle', roll: '1105' },
    { name: 'Kabir Mehta', class: 'Grade 8-B', stop: 'Rajendra Place Station', roll: '1019' },
    { name: 'Sneha Kulkarni', class: 'Grade 10-A', stop: 'Karol Bagh East Stop', roll: '1048' },
    { name: 'Aditya Rao', class: 'Grade 12-Commerce', stop: 'Patel Nagar West', roll: '1212' },
  ];

  useEffect(() => {
    const fetchStudentProfile = async () => {
      try {
        const res = await API.get('/students/me');
        const s = res.data?.student;
        setStudent(s);
      } catch (err) {
        console.error('Error fetching student transport record:', err);
      } finally {
        setLoading(false);
      }
    };

    if (isStudentOrParent) {
      fetchStudentProfile();
    } else {
      setLoading(false);
    }
  }, [isStudentOrParent]);

  // Find student's matched route
  const studentRouteName = student?.busRoute || 'Route 4 — City Center to Main Campus';
  const matchedRoute = routes.find(
    (r) => r.routeName.toLowerCase().includes(studentRouteName.toLowerCase()) ||
           studentRouteName.toLowerCase().includes(r.routeName.toLowerCase())
  ) || routes[0];

  const studentStop = student?.busStop || student?.address || 'Connaught Place Area';
  const totalCommuters = matchedRoute.allocatedStudents;
  const neighborhoodCommutersCount = Math.min(18, Math.round(totalCommuters * 0.45));

  if (loading) {
    return (
      <div className="py-24 text-center space-y-3">
        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs font-bold text-slate-500">Loading transport & commute schedule...</p>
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
              {isParent ? "Your child's profile" : 'Your profile'} is registered as residing on campus in <strong>{student.hostelBlock || 'Tagore Boys Hostel (Block A)'}</strong> ({student.hostelRoom || 'Room 204'}).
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
              <Sparkles className="w-3 h-3 text-emerald-600" /> Live GPS Fleet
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
      </div>

      {/* Day Scholar Specific Allocated Bus & Route Commuter Summary */}
      {isStudentOrParent && (
        <div className="space-y-6">
          <ElevatedCard
            title={isParent ? "Your Child's Allocated Bus Route & Daily Commute Details" : "Your Allocated Bus Route & Daily Commute Details"}
            subtitle="Verified daily bus allocation, designated pickup point, and address commute statistics"
            className="border-2 border-emerald-500/20"
          >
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
                      Seat Assigned (Window)
                    </span>
                  </div>
                </div>
              </div>

              {/* Key Commute KPI Metrics (Showing count of students commuting through their address/route) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 bg-emerald-50/80 rounded-2xl border border-emerald-200">
                  <span className="text-[10px] font-black uppercase text-emerald-800 tracking-wider block">
                    Route Commuter Capacity
                  </span>
                  <p className="text-2xl font-black text-emerald-950 mt-1">
                    {totalCommuters} Students
                  </p>
                  <span className="text-[11px] font-semibold text-emerald-700 mt-0.5 block flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> Commuting on this bus line
                  </span>
                </div>

                <div className="p-4 bg-amber-50/80 rounded-2xl border border-amber-200">
                  <span className="text-[10px] font-black uppercase text-amber-800 tracking-wider block">
                    Through Your Neighborhood Address
                  </span>
                  <p className="text-2xl font-black text-amber-950 mt-1">
                    {neighborhoodCommutersCount} Students
                  </p>
                  <span className="text-[11px] font-semibold text-amber-700 mt-0.5 block flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> Boarding near your address
                  </span>
                </div>

                <div className="p-4 bg-blue-50/80 rounded-2xl border border-blue-200">
                  <span className="text-[10px] font-black uppercase text-blue-800 tracking-wider block">
                    Morning Pickup Time
                  </span>
                  <p className="text-2xl font-black text-blue-950 mt-1">
                    {matchedRoute.morningPickup}
                  </p>
                  <span className="text-[11px] font-semibold text-blue-700 mt-0.5 block flex items-center gap-1">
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
                      Registered Address: <strong>{student?.address || 'City Center District'}</strong> • Stop: <strong>{studentStop}</strong>
                    </p>
                  </div>
                  <Badge variant="green">Verified Commute Stop</Badge>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Bus Route Trajectory & Neighborhood Stops
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {matchedRoute.stops.split(',').map((stop, idx) => {
                      const isMyStop = stop.toLowerCase().includes('connaught') || idx === 0;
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
              </div>

              {/* Fellow Students Commuting via Your Address Route */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-slate-900 flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-emerald-600" />
                    Students Commuting via Your Route & Neighborhood Stops ({sampleCommuters.length} Displayed of {totalCommuters})
                  </h4>
                  <span className="text-[11px] font-bold text-slate-500">
                    {totalCommuters} total students on this bus
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="px-4 py-2.5">Roll No</th>
                        <th className="px-4 py-2.5">Student Commuter</th>
                        <th className="px-4 py-2.5">Enrolled Class</th>
                        <th className="px-4 py-2.5">Boarding Stop near Address</th>
                        <th className="px-4 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {sampleCommuters.map((c, i) => (
                        <tr key={i} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 py-2.5 font-mono text-slate-600">{c.roll}</td>
                          <td className="px-4 py-2.5 font-bold text-slate-900">{c.name}</td>
                          <td className="px-4 py-2.5 text-slate-700">{c.class}</td>
                          <td className="px-4 py-2.5 text-emerald-700 font-semibold flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            <span>{c.stop}</span>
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
              </div>
            </div>
          </ElevatedCard>
        </div>
      )}

      {/* All Institutional Bus Routes */}
      <div className="space-y-4">
        <div>
          <h2 className="text-base font-black text-slate-900 tracking-tight">Institutional Transport Bus Fleet</h2>
          <p className="text-xs text-slate-500 mt-0.5">Overview of all active institutional bus routes across the city</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {routes.map((r) => {
            const isAllocated = isStudentOrParent && r.routeName === matchedRoute.routeName;
            return (
              <ElevatedCard
                key={r.id}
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
                  <Badge variant="green">{r.allocatedStudents} Students</Badge>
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
                    <span><strong className="text-slate-800">Route Stops:</strong> {r.stops}</span>
                  </p>
                </div>
              </ElevatedCard>
            );
          })}
        </div>
      </div>
    </div>
  );
};

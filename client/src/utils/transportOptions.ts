import API from '../services/api';

export interface TransportOption {
  key: string;
  value: string;
  label: string;
  busNumber: string;
  driverName?: string;
}

export interface TransportOptionsSummary {
  options: TransportOption[];
  busCount: number;
}

/**
 * Normalizes transport dashboard/vehicles/routes payloads into unified bus & route options
 * for Day Scholar assignment dropdowns.
 */
export function buildTransportOptions(payload: any): TransportOption[] {
  if (!payload) return [];

  // Unwrap API envelope { success: true, data: { vehicles, routes, scheduledTrips } }
  const source =
    payload?.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
      ? payload.data
      : payload;

  const vehicles: any[] = Array.isArray(source.vehicles)
    ? source.vehicles
    : Array.isArray(payload.vehicles)
      ? payload.vehicles
      : [];
  const routes: any[] = Array.isArray(source.routes)
    ? source.routes
    : Array.isArray(payload.routes)
      ? payload.routes
      : [];
  const scheduledTrips: any[] = Array.isArray(source.scheduledTrips)
    ? source.scheduledTrips
    : Array.isArray(payload.scheduledTrips)
      ? payload.scheduledTrips
      : [];

  const options: TransportOption[] = [];
  const seenValues = new Set<string>();

  const pushOption = (opt: TransportOption) => {
    const normVal = opt.value.trim();
    if (!normVal || seenValues.has(normVal.toLowerCase())) return;
    seenValues.add(normVal.toLowerCase());
    options.push({ ...opt, value: normVal });
  };

  // 1. Primary: Registered fleet buses from Transport & Fleet Ops
  for (const v of vehicles) {
    const reg = String(v.registrationNo || '').trim();
    const code = String(v.vehicleCode || '').trim();
    if (!reg && !code) continue;

    const matchedTrip = scheduledTrips.find(
      (t: any) =>
        String(t.vehicleId || '') === String(v._id || '') ||
        (Array.isArray(t.assignedBuses) &&
          t.assignedBuses.some((b: any) => String(b.vehicleId || '') === String(v._id || ''))) ||
        (reg && String(t.vehicleNo || '').toUpperCase().includes(reg.toUpperCase()))
    );

    const place =
      (v.routeName && v.routeName !== 'Unassigned' ? String(v.routeName).trim() : '') ||
      String(matchedTrip?.location || '').trim() ||
      String(v.scheduledLocation || '').trim() ||
      String(v.location || '').trim() ||
      'Campus Depot';

    const busLabel = [code, reg].filter(Boolean).join(' · ');
    const value = `${busLabel} — ${place}`;
    const driverPart = v.driverName ? ` · Driver: ${v.driverName}` : '';

    pushOption({
      key: `veh-${v._id || busLabel}`,
      value,
      label: `${value}${driverPart}`,
      busNumber: reg || code,
      driverName: v.driverName || '',
    });
  }

  // 2. Scheduled trip routes / locations with assigned buses
  for (const t of scheduledTrips) {
    const loc = String(t.location || t.routeName || '').trim();
    const busNo = String(t.vehicleNo || '').trim();
    if (!loc && !busNo) continue;
    const value = busNo ? `${busNo} — ${loc || 'Scheduled Trip'}` : loc;
    pushOption({
      key: `trip-${t._id || value}`,
      value,
      label: t.driverName ? `${value} · Driver: ${t.driverName}` : value,
      busNumber: busNo,
      driverName: t.driverName || '',
    });
  }

  // 3. Dedicated configured routes (TransportRoute)
  for (const r of routes) {
    const name = String(r.routeName || '').trim();
    const busNo = String(r.vehicleNo || r.busNumber || '').trim();
    if (!name) continue;
    pushOption({
      key: `route-${r._id || name}`,
      value: name,
      label: busNo ? `${name} (${busNo})` : name,
      busNumber: busNo,
    });
  }

  return options;
}

/**
 * Fetches fleet buses, scheduled trips, and routes for Day Scholar bus assignment dropdowns.
 */
export async function fetchAvailableTransportOptions(): Promise<TransportOptionsSummary> {
  const [dashRes, vehRes, routeRes] = await Promise.allSettled([
    API.get('/transport/dashboard'),
    API.get('/transport/vehicles'),
    API.get('/transport/routes'),
  ]);

  const dashData =
    dashRes.status === 'fulfilled'
      ? dashRes.value.data?.data || dashRes.value.data || {}
      : {};
  const vehiclesList =
    Array.isArray(dashData.vehicles) && dashData.vehicles.length > 0
      ? dashData.vehicles
      : vehRes.status === 'fulfilled'
        ? vehRes.value.data?.vehicles || vehRes.value.data?.data || []
        : [];
  const routesList =
    Array.isArray(dashData.routes) && dashData.routes.length > 0
      ? dashData.routes
      : routeRes.status === 'fulfilled'
        ? routeRes.value.data?.routes || routeRes.value.data?.data || []
        : [];
  const scheduledTrips = Array.isArray(dashData.scheduledTrips) ? dashData.scheduledTrips : [];

  const mergedPayload = {
    vehicles: vehiclesList,
    routes: routesList,
    scheduledTrips,
  };

  return {
    options: buildTransportOptions(mergedPayload),
    busCount: vehiclesList.length,
  };
}

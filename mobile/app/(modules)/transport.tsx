import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bus, MapPin, Plus, Trash2 } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { useConfirm } from '../../src/context/ConfirmContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { Badge } from '../../src/components/ui/StatCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState } from '../../src/components/ui/Common';
import { Colors, Radii } from '../../src/theme/tokens';
import { getStatusTone } from '../../src/utils/formatters';
import type { TransportRouteRecord } from '../../src/types';

export default function TransportModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ tab?: string }>();

  const canManage = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TRANSPORT_MANAGER'].includes(
    user?.role || ''
  );

  const [tab, setTab] = useState<'routes' | 'vehicles'>(
    (params.tab as 'routes' | 'vehicles') || 'routes'
  );
  const [showAdd, setShowAdd] = useState(false);

  const [routeForm, setRouteForm] = useState({
    routeName: '',
    vehicleNo: '',
    driver: '',
    phone: '',
    morningPickup: '07:30 AM',
    eveningDrop: '03:45 PM',
    stops: '',
  });

  const routesQ = useQuery({
    queryKey: ['transport-routes'],
    queryFn: async () => {
      const res = await API.get('/transport/routes');
      return (res.data?.routes || res.data?.data || []) as TransportRouteRecord[];
    },
  });

  const vehiclesQ = useQuery({
    queryKey: ['transport-vehicles'],
    enabled: tab === 'vehicles',
    queryFn: async () => {
      const res = await API.get('/transport/vehicles');
      return (res.data?.vehicles || res.data?.data || []) as Array<{
        _id: string;
        registrationNo: string;
        model?: string;
        capacity?: number;
        routeName?: string;
        status: string;
      }>;
    },
  });

  const createRouteM = useMutation({
    mutationFn: () => API.post('/transport/routes', routeForm),
    onSuccess: () => {
      setShowAdd(false);
      setRouteForm({
        routeName: '',
        vehicleNo: '',
        driver: '',
        phone: '',
        morningPickup: '07:30 AM',
        eveningDrop: '03:45 PM',
        stops: '',
      });
      queryClient.invalidateQueries({ queryKey: ['transport-routes'] });
      showToast('Bus route added!', 'success');
    },
    onError: () => showToast('Failed to create route.', 'error'),
  });

  const deleteRouteM = useMutation({
    mutationFn: (id: string) => API.delete(`/transport/routes/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transport-routes'] });
      showToast('Route deleted.', 'info');
    },
  });

  return (
    <ScreenShell
      title="Campus Transport"
      subtitle="Bus Routes & Fleet Status"
      showBack
      refreshing={routesQ.isRefetching || vehiclesQ.isRefetching}
      onRefresh={() => {
        routesQ.refetch();
        if (tab === 'vehicles') vehiclesQ.refetch();
      }}
      rightAction={
        canManage && tab === 'routes' ? (
          <PillButton
            label={showAdd ? 'Close' : 'Add Route'}
            size="sm"
            variant="green"
            icon={<Plus size={14} color="#FFFFFF" />}
            onPress={() => setShowAdd(!showAdd)}
          />
        ) : null
      }
    >
      <View style={styles.seg}>
        {(['routes', 'vehicles'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={[styles.segBtn, tab === t && styles.segActive]}
          >
            <Text style={[styles.segText, tab === t && styles.segTextActive]}>
              {t === 'routes' ? 'Bus Routes' : 'Fleet Vehicles'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'routes' && (
        <View style={{ gap: 12 }}>
          {showAdd && canManage && (
            <ElevatedCard title="Add Bus Route">
              <View style={{ gap: 10 }}>
                <FormField
                  label="Route Name"
                  required
                  value={routeForm.routeName}
                  onChangeText={(v) => setRouteForm({ ...routeForm, routeName: v })}
                  placeholder="e.g. Route 4 — City Center"
                />
                <FormField
                  label="Vehicle Number"
                  required
                  value={routeForm.vehicleNo}
                  onChangeText={(v) => setRouteForm({ ...routeForm, vehicleNo: v })}
                  placeholder="DL-01-AB-1042"
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <FormField
                      label="Driver Name"
                      required
                      value={routeForm.driver}
                      onChangeText={(v) => setRouteForm({ ...routeForm, driver: v })}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FormField
                      label="Driver Phone"
                      required
                      value={routeForm.phone}
                      onChangeText={(v) => setRouteForm({ ...routeForm, phone: v })}
                      keyboardType="phone-pad"
                    />
                  </View>
                </View>
                <FormField
                  label="Stops (comma separated)"
                  value={routeForm.stops}
                  onChangeText={(v) => setRouteForm({ ...routeForm, stops: v })}
                  placeholder="Stop A, Stop B, Campus"
                />
                <PillButton
                  label="Save Route"
                  variant="green"
                  loading={createRouteM.isPending}
                  onPress={() => {
                    if (!routeForm.routeName.trim() || !routeForm.vehicleNo.trim() || !routeForm.driver.trim()) {
                      showToast('Route name, vehicle number, and driver are required.', 'error');
                      return;
                    }
                    createRouteM.mutate();
                  }}
                />
              </View>
            </ElevatedCard>
          )}

          {(routesQ.data || []).length === 0 ? (
            <EmptyState
              icon={<MapPin size={22} color={Colors.textMuted} />}
              title="No Bus Routes"
              description="Campus bus lines configured in MongoDB will appear here."
            />
          ) : (
            (routesQ.data || []).map((r) => (
              <ElevatedCard key={r._id}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{r.routeName}</Text>
                    <Text style={styles.sub}>
                      Vehicle: {r.vehicleNo} • Driver: {r.driver} ({r.phone})
                    </Text>
                    <Text style={styles.sub}>
                      Pickup: {r.morningPickup || 'TBD'} • Drop: {r.eveningDrop || 'TBD'}
                    </Text>
                    {r.stops ? (
                      <Text style={styles.sub}>
                        Stops: {Array.isArray(r.stops) ? r.stops.join(', ') : r.stops}
                      </Text>
                    ) : null}
                  </View>
                  {canManage && (
                    <TouchableOpacity
                      onPress={async () => {
                        const ok = await confirm({
                          title: 'Delete Route',
                          message: `Delete "${r.routeName}"?`,
                          confirmLabel: 'Delete',
                          destructive: true,
                        });
                        if (ok) deleteRouteM.mutate(r._id);
                      }}
                    >
                      <Trash2 size={16} color={Colors.roseBrand} />
                    </TouchableOpacity>
                  )}
                </View>
              </ElevatedCard>
            ))
          )}
        </View>
      )}

      {tab === 'vehicles' && (
        <View style={{ gap: 10 }}>
          {(vehiclesQ.data || []).length === 0 ? (
            <EmptyState
              icon={<Bus size={22} color={Colors.textMuted} />}
              title="No Fleet Vehicles"
              description="Registered campus vehicles appear here."
            />
          ) : (
            (vehiclesQ.data || []).map((v) => (
              <ElevatedCard key={v._id}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{v.registrationNo}</Text>
                    <Text style={styles.sub}>
                      {v.model || 'School Bus'} • {v.capacity || 40} seats
                      {v.routeName ? ` • ${v.routeName}` : ''}
                    </Text>
                  </View>
                  <Badge label={v.status} tone={getStatusTone(v.status)} />
                </View>
              </ElevatedCard>
            ))
          )}
        </View>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  seg: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.pill,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  segBtn: { flex: 1, minHeight: 38, borderRadius: Radii.pill, justifyContent: 'center', alignItems: 'center' },
  segActive: { backgroundColor: Colors.surface },
  segText: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary },
  segTextActive: { color: Colors.emeraldDeep, fontWeight: '800' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
});

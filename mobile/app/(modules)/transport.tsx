import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, Trash2 } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { useConfirm } from '../../src/context/ConfirmContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState } from '../../src/components/ui/Common';
import { Colors } from '../../src/theme/tokens';
import type { TransportRouteRecord } from '../../src/types';

export default function TransportModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();

  const canManage = ['PRINCIPAL', 'TRANSPORT_MANAGER'].includes(user?.role || '');
  const [showAdd, setShowAdd] = useState(false);

  const [routeForm, setRouteForm] = useState({
    routeName: '',
    vehicleNo: '',
    driver: '',
    phone: '',
    morningPickup: '',
    eveningDrop: '',
    stops: '',
  });

  const routesQ = useQuery({
    queryKey: ['transport-routes'],
    queryFn: async () => {
      const res = await API.get('/transport/routes');
      return (res.data?.routes || res.data?.data || []) as TransportRouteRecord[];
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
        morningPickup: '',
        eveningDrop: '',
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
      subtitle="Bus Routes, Timings & Stops"
      showBack
      refreshing={routesQ.isRefetching}
      onRefresh={() => routesQ.refetch()}
      rightAction={
        canManage ? (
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
              placeholder="e.g. DL-01-AB-1042"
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
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <FormField
                  label="Morning Pickup"
                  value={routeForm.morningPickup}
                  onChangeText={(v) => setRouteForm({ ...routeForm, morningPickup: v })}
                  placeholder="e.g. 07:30 AM"
                />
              </View>
              <View style={{ flex: 1 }}>
                <FormField
                  label="Evening Drop"
                  value={routeForm.eveningDrop}
                  onChangeText={(v) => setRouteForm({ ...routeForm, eveningDrop: v })}
                  placeholder="e.g. 03:45 PM"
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
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
});

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  BedDouble,
  BookOpen,
  Bus,
  CreditCard,
  IndianRupee,
  Library,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react-native';
import API from '../../services/api';
import { ElevatedCard } from '../ui/ElevatedCard';
import { StatCard, Badge } from '../ui/StatCard';
import { PillButton } from '../ui/PillButton';
import { Colors, Radii } from '../../theme/tokens';
import { formatINR, getStatusTone } from '../../utils/formatters';
import type { FeePaymentRecord, TransportRouteRecord } from '../../types';

export const AccountantRoleDashboard: React.FC = () => {
  const router = useRouter();
  const { data, isLoading } = useQuery({
    queryKey: ['accountant-dashboard'],
    queryFn: async () => {
      const res = await API.get('/finance/dashboard');
      return res.data?.data || {};
    },
  });

  const stats = data?.stats || {};
  const recentPayments: FeePaymentRecord[] = data?.recentPayments || [];

  return (
    <View style={styles.container}>
      <View style={styles.statsGrid}>
        <StatCard
          title="Collected"
          value={isLoading ? '...' : formatINR(stats.totalCollected)}
          icon={<IndianRupee size={20} color={Colors.emeraldBrand} />}
          badgeText="Paid"
          tone="green"
        />
        <StatCard
          title="Pending Dues"
          value={isLoading ? '...' : formatINR(stats.totalDues)}
          icon={<AlertCircle size={20} color={Colors.amberBrand} />}
          badgeText={`${stats.defaultersCount || 0} Due`}
          tone="amber"
        />
        <StatCard
          title="Net Balance"
          value={isLoading ? '...' : formatINR(stats.netBalance)}
          icon={<CreditCard size={20} color={Colors.blueBrand} />}
          tone="blue"
        />
        <StatCard
          title="Efficiency"
          value={isLoading ? '...' : `${stats.collectionEfficiency ?? 0}%`}
          icon={<ShieldCheck size={20} color={Colors.indigoBrand} />}
          tone="indigo"
        />
      </View>

      <View style={styles.actions}>
        <PillButton
          label="Collect Fee"
          variant="green"
          style={{ flex: 1 }}
          onPress={() => router.push('/(modules)/finance?tab=collect')}
        />
        <PillButton
          label="View Receipts"
          variant="blue"
          style={{ flex: 1 }}
          onPress={() => router.push('/(modules)/finance?tab=receipts')}
        />
      </View>

      <ElevatedCard title="Recent Cashier Payments" subtitle="Latest verified fee transactions">
        {recentPayments.length === 0 ? (
          <Text style={styles.muted}>No fee payments recorded in database yet.</Text>
        ) : (
          <View style={styles.listGap}>
            {recentPayments.map((p) => (
              <View key={p._id} style={styles.rowCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{p.studentName || 'Student'}</Text>
                  <Text style={styles.rowSub}>
                    {p.receiptNumber || 'REC'} • {p.paymentMode}
                  </Text>
                </View>
                <Text style={styles.amount}>{formatINR(p.amountPaid)}</Text>
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>
    </View>
  );
};

export const LibrarianRoleDashboard: React.FC = () => {
  const router = useRouter();
  const { data, isLoading } = useQuery({
    queryKey: ['librarian-dashboard'],
    queryFn: async () => {
      const [bookRes, issRes, stuRes] = await Promise.allSettled([
        API.get('/library/books'),
        API.get('/library/issues'),
        API.get('/students', { params: { limit: 1 } }),
      ]);
      const books = bookRes.status === 'fulfilled' ? bookRes.value.data?.books || [] : [];
      const issues = issRes.status === 'fulfilled' ? issRes.value.data?.issues || [] : [];
      const members =
        stuRes.status === 'fulfilled'
          ? stuRes.value.data?.pagination?.total ?? stuRes.value.data?.count ?? 0
          : 0;
      return { books, issues, members };
    },
  });

  const activeLoans = (data?.issues || []).filter((i: { status: string }) => i.status === 'ISSUED');
  const overdue = (data?.issues || []).filter((i: { status: string }) => i.status === 'OVERDUE');

  return (
    <View style={styles.container}>
      <View style={styles.statsGrid}>
        <StatCard
          title="Catalog Titles"
          value={isLoading ? '...' : String(data?.books.length || 0)}
          icon={<Library size={20} color={Colors.blueBrand} />}
          tone="blue"
        />
        <StatCard
          title="Members"
          value={isLoading ? '...' : String(data?.members || 0)}
          icon={<Users size={20} color={Colors.emeraldBrand} />}
          tone="green"
        />
        <StatCard
          title="On Loan"
          value={isLoading ? '...' : String(activeLoans.length)}
          icon={<BookOpen size={20} color={Colors.indigoBrand} />}
          tone="indigo"
        />
        <StatCard
          title="Overdue"
          value={isLoading ? '...' : String(overdue.length)}
          icon={<AlertCircle size={20} color={Colors.amberBrand} />}
          tone="amber"
        />
      </View>

      <View style={styles.actions}>
        <PillButton
          label="Issue / Return Book"
          variant="green"
          style={{ flex: 1 }}
          onPress={() => router.push('/(modules)/library?tab=circulation')}
        />
        <PillButton
          label="Book Catalog"
          variant="blue"
          style={{ flex: 1 }}
          onPress={() => router.push('/(modules)/library')}
        />
      </View>
    </View>
  );
};

export const WardenRoleDashboard: React.FC = () => {
  const router = useRouter();
  const { data, isLoading } = useQuery({
    queryKey: ['warden-dashboard'],
    queryFn: async () => {
      const res = await API.get('/hostel/dashboard');
      return res.data || {};
    },
  });

  const stats = data?.stats || {};
  const outpasses: Array<{ _id: string; studentName: string; destination?: string; status: string }> =
    data?.recentOutpasses || [];

  return (
    <View style={styles.container}>
      <View style={styles.statsGrid}>
        <StatCard
          title="Residents"
          value={isLoading ? '...' : String(stats.totalResidents || 0)}
          icon={<Users size={20} color={Colors.emeraldBrand} />}
          tone="green"
        />
        <StatCard
          title="Occupancy"
          value={isLoading ? '...' : `${stats.occupancyRate || 0}%`}
          icon={<BedDouble size={20} color={Colors.blueBrand} />}
          badgeText={`${stats.vacantBeds || 0} Free`}
          tone="blue"
        />
        <StatCard
          title="Outpasses"
          value={isLoading ? '...' : String(stats.activeOutpassesCount || 0)}
          icon={<ShieldCheck size={20} color={Colors.indigoBrand} />}
          tone="indigo"
        />
        <StatCard
          title="Complaints"
          value={isLoading ? '...' : String(stats.openComplaintsCount || 0)}
          icon={<AlertCircle size={20} color={Colors.amberBrand} />}
          tone="amber"
        />
      </View>

      <View style={styles.actions}>
        <PillButton
          label="Hostel Desk"
          variant="green"
          style={{ flex: 1 }}
          onPress={() => router.push('/(modules)/hostel')}
        />
        <PillButton
          label="Outpass & Mess"
          variant="blue"
          style={{ flex: 1 }}
          onPress={() => router.push('/(tabs)/operations')}
        />
      </View>

      <ElevatedCard title="Recent Gate Passes" subtitle="Live resident outpass requests">
        {outpasses.length === 0 ? (
          <Text style={styles.muted}>No outpass requests in database.</Text>
        ) : (
          <View style={styles.listGap}>
            {outpasses.slice(0, 4).map((o) => (
              <View key={o._id} style={styles.rowCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{o.studentName}</Text>
                  <Text style={styles.rowSub}>{o.destination || 'Campus Outpass'}</Text>
                </View>
                <Badge label={o.status} tone={getStatusTone(o.status)} />
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>
    </View>
  );
};

export const TransportRoleDashboard: React.FC = () => {
  const router = useRouter();
  const { data, isLoading } = useQuery({
    queryKey: ['transport-dashboard'],
    queryFn: async () => {
      const res = await API.get('/transport/dashboard');
      return res.data?.data || {};
    },
  });

  const routes: TransportRouteRecord[] = data?.routes || [];

  return (
    <View style={styles.container}>
      <View style={styles.statsGrid}>
        <StatCard
          title="Active Routes"
          value={isLoading ? '...' : String(data?.activeRoutesCount || 0)}
          icon={<MapPin size={20} color={Colors.emeraldBrand} />}
          tone="green"
        />
        <StatCard
          title="Fleet Vehicles"
          value={isLoading ? '...' : String(data?.totalVehiclesCount || 0)}
          icon={<Bus size={20} color={Colors.blueBrand} />}
          tone="blue"
        />
        <StatCard
          title="Commuters"
          value={isLoading ? '...' : String(data?.allocatedStudentsCount || 0)}
          icon={<Users size={20} color={Colors.indigoBrand} />}
          tone="indigo"
        />
        <StatCard
          title="Maintenance"
          value={isLoading ? '...' : String(data?.maintenanceCount || 0)}
          icon={<AlertCircle size={20} color={Colors.amberBrand} />}
          tone="amber"
        />
      </View>

      <ElevatedCard
        title="Active Bus Lines"
        rightAction={
          <PillButton
            label="Manage"
            size="sm"
            variant="green"
            onPress={() => router.push('/(modules)/transport')}
          />
        }
      >
        {routes.length === 0 ? (
          <Text style={styles.muted}>No transport routes added yet.</Text>
        ) : (
          <View style={styles.listGap}>
            {routes.slice(0, 5).map((r) => (
              <View key={r._id} style={styles.rowCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{r.routeName}</Text>
                  <Text style={styles.rowSub}>
                    {r.vehicleNo} • Driver: {r.driver} ({r.phone})
                  </Text>
                </View>
                <Badge label={r.morningPickup || 'Scheduled'} tone="green" />
              </View>
            ))}
          </View>
        )}
      </ElevatedCard>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 14 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  actions: { flexDirection: 'row', gap: 10 },
  listGap: { gap: 10 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: Radii.md,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  rowTitle: { fontSize: 13, fontWeight: '800', color: Colors.textPrimary },
  rowSub: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  amount: { fontSize: 14, fontWeight: '900', color: Colors.emeraldDeep },
  muted: { fontSize: 13, color: Colors.textSecondary },
});

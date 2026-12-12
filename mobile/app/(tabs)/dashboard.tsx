import React, { useState } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { User as UserIcon } from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { ScreenShell } from '../../src/components/ui/ScreenShell';
import { PrincipalRoleDashboard } from '../../src/components/dashboards/PrincipalRoleDashboard';
import { TeacherRoleDashboard } from '../../src/components/dashboards/TeacherRoleDashboard';
import { StudentRoleDashboard } from '../../src/components/dashboards/StudentRoleDashboard';
import { ParentRoleDashboard } from '../../src/components/dashboards/ParentRoleDashboard';
import {
  AccountantRoleDashboard,
  LibrarianRoleDashboard,
  WardenRoleDashboard,
} from '../../src/components/dashboards/StaffRoleDashboards';
import {
  TransportManagerRoleDashboard,
  ExamControllerRoleDashboard,
  ReceptionistRoleDashboard,
  NurseRoleDashboard,
  SecurityRoleDashboard,
} from '../../src/components/dashboards/NewCampusRoleDashboards';
import { formatRoleLabel } from '../../src/utils/formatters';
import { Colors, Radii } from '../../src/theme/tokens';

export default function DashboardTab() {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries();
    } finally {
      setRefreshing(false);
    }
  };

  const renderByRole = () => {
    switch (user?.role) {
      case 'PRINCIPAL':
        return <PrincipalRoleDashboard />;
      case 'TEACHER':
        return <TeacherRoleDashboard />;
      case 'STUDENT':
        return <StudentRoleDashboard />;
      case 'PARENT':
        return <ParentRoleDashboard />;
      case 'ACCOUNTANT':
        return <AccountantRoleDashboard />;
      case 'LIBRARIAN':
        return <LibrarianRoleDashboard />;
      case 'WARDEN':
        return <WardenRoleDashboard />;
      case 'TRANSPORT_MANAGER':
        return <TransportManagerRoleDashboard />;
      case 'EXAM_CONTROLLER':
        return <ExamControllerRoleDashboard />;
      case 'RECEPTIONIST':
        return <ReceptionistRoleDashboard />;
      case 'NURSE':
        return <NurseRoleDashboard />;
      case 'SECURITY':
        return <SecurityRoleDashboard />;
      default:
        return <StudentRoleDashboard />;
    }
  };

  return (
    <ScreenShell
      title={`Hi, ${user?.name?.split(' ')[0] || 'User'}`}
      subtitle={`${formatRoleLabel(user?.role)} Portal • Edu Sync AI`}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      rightAction={
        <TouchableOpacity
          onPress={() => router.push('/(modules)/profile')}
          style={{
            width: 38,
            height: 38,
            borderRadius: Radii.pill,
            backgroundColor: Colors.emeraldSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
          accessibilityLabel="Open profile"
        >
          <UserIcon size={18} color={Colors.emeraldDeep} />
        </TouchableOpacity>
      }
    >
      <View>{renderByRole()}</View>
    </ScreenShell>
  );
}

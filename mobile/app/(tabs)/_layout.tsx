import React, { ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { BlurTargetView } from 'expo-blur';
import {
  Bell,
  BookOpen,
  Briefcase,
  Bus,
  GraduationCap,
  Grid,
  Home,
  LayoutDashboard,
} from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/theme/tokens';
import { LiquidGlassTabBar, MobileTabBarProps } from '../../src/components/navigation/LiquidGlassTabBar';

interface TabBarSyncProps {
  tabProps: MobileTabBarProps;
  onSync: (props: MobileTabBarProps) => void;
}

const TabBarSync: React.FC<TabBarSyncProps> = ({ tabProps, onSync }) => {
  const latestPropsRef = useRef(tabProps);
  latestPropsRef.current = tabProps;

  const signature = `${tabProps.state.index}|${tabProps.insets.bottom}|${tabProps.state.routes
    .map((r) => `${r.key}:${tabProps.descriptors[r.key]?.options?.title || ''}`)
    .join(',')}`;

  useEffect(() => {
    onSync(latestPropsRef.current);
  }, [signature, onSync]);

  return null;
};

export default function TabsLayout() {
  const { user, studentType, isAuthenticated, loading } = useAuth();
  const blurTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const [floatingTabProps, setFloatingTabProps] = useState<MobileTabBarProps | null>(null);

  const handleTabSync = useCallback((nextProps: MobileTabBarProps) => {
    setFloatingTabProps(nextProps);
  }, []);

  if (!loading && !isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  const role = user?.role || 'STUDENT';

  const getTab2Config = () => {
    switch (role) {
      case 'ACCOUNTANT':
        return { title: 'Invoices', icon: Briefcase };
      case 'LIBRARIAN':
        return { title: 'Catalog', icon: BookOpen };
      case 'WARDEN':
        return { title: 'Rooms', icon: Home };
      case 'TRANSPORT_MANAGER':
        return { title: 'Routes', icon: Bus };
      case 'EXAM_CONTROLLER':
        return { title: 'Exams', icon: BookOpen };
      case 'RECEPTIONIST':
        return { title: 'Visitors', icon: Briefcase };
      case 'NURSE':
        return { title: 'Clinic', icon: Briefcase };
      case 'SECURITY':
        return { title: 'Passes', icon: Briefcase };
      case 'PRINCIPAL':
        return { title: 'People', icon: GraduationCap };
      case 'TEACHER':
        return { title: 'Classes', icon: GraduationCap };
      default:
        return { title: 'Academics', icon: BookOpen };
    }
  };

  const getTab3Config = () => {
    if (role === 'STUDENT' || role === 'PARENT') {
      return studentType === 'Hostel'
        ? { title: 'Hostel', icon: Home }
        : studentType === 'Day Scholar'
        ? { title: 'Bus', icon: Bus }
        : { title: 'Campus', icon: Briefcase };
    }
    switch (role) {
      case 'ACCOUNTANT':
        return { title: 'Collect', icon: Briefcase };
      case 'LIBRARIAN':
        return { title: 'Desk', icon: Briefcase };
      case 'WARDEN':
        return { title: 'Hostel Ops', icon: Briefcase };
      case 'TRANSPORT_MANAGER':
        return { title: 'Fleet Ops', icon: Bus };
      case 'EXAM_CONTROLLER':
        return { title: 'Results', icon: BookOpen };
      case 'RECEPTIONIST':
        return { title: 'Inquiries', icon: Briefcase };
      case 'NURSE':
        return { title: 'Profiles', icon: Briefcase };
      case 'SECURITY':
        return { title: 'Gate Log', icon: Briefcase };
      case 'TEACHER':
        return { title: 'Coursework', icon: BookOpen };
      default:
        return { title: 'Campus', icon: Briefcase };
    }
  };

  const tab2 = getTab2Config();
  const tab3 = getTab3Config();
  const Tab2Icon = tab2.icon;
  const Tab3Icon = tab3.icon;

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bgMain }}>
      <BlurTargetView ref={blurTargetRef} style={{ flex: 1 }}>
        <Tabs
          tabBar={(props) => <TabBarSync tabProps={props} onSync={handleTabSync} />}
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: Colors.emeraldDeep,
            tabBarInactiveTintColor: Colors.textSecondary,
          }}
        >
          <Tabs.Screen
            name="dashboard"
            options={{
              title: 'Home',
              tabBarIcon: ({ color, size }) => <LayoutDashboard size={size - 2} color={color} />,
            }}
          />
          <Tabs.Screen
            name="academics"
            options={{
              title: tab2.title,
              tabBarIcon: ({ color, size }) => <Tab2Icon size={size - 2} color={color} />,
            }}
          />
          <Tabs.Screen
            name="operations"
            options={{
              title: tab3.title,
              tabBarIcon: ({ color, size }) => <Tab3Icon size={size - 2} color={color} />,
            }}
          />
          <Tabs.Screen
            name="notices"
            options={{
              title: 'Notices',
              tabBarIcon: ({ color, size }) => <Bell size={size - 2} color={color} />,
            }}
          />
          <Tabs.Screen
            name="more"
            options={{
              title: 'More',
              tabBarIcon: ({ color, size }) => <Grid size={size - 2} color={color} />,
            }}
          />
        </Tabs>
      </BlurTargetView>

      {floatingTabProps ? (
        <LiquidGlassTabBar {...floatingTabProps} blurTarget={blurTargetRef} />
      ) : null}
    </View>
  );
}

import React from 'react';
import { Redirect, Tabs } from 'expo-router';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/theme/tokens';

export default function TabsLayout() {
  const { user, studentType, isAuthenticated, loading } = useAuth();
  const insets = useSafeAreaInsets();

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
      case 'SUPER_ADMIN':
      case 'INSTITUTION_ADMIN':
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
        : { title: 'Bus', icon: Bus };
    }
    switch (role) {
      case 'ACCOUNTANT':
        return { title: 'Collect', icon: Briefcase };
      case 'LIBRARIAN':
        return { title: 'Desk', icon: Briefcase };
      case 'WARDEN':
        return { title: 'Hostel Ops', icon: Briefcase };
      case 'TRANSPORT_MANAGER':
        return { title: 'Fleet', icon: Bus };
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
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.emeraldDeep,
        tabBarInactiveTintColor: Colors.textSecondary,
        tabBarStyle: {
          backgroundColor: Colors.surface,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingBottom: Math.max(8, insets.bottom),
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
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
  );
}

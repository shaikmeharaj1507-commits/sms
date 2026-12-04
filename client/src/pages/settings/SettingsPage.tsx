import React from 'react';
import { InstitutionSettingsPage } from '../admin/InstitutionSettingsPage';
import { SuperAdminSettingsPage } from '../superadmin/SuperAdminSettingsPage';
import { useAuth } from '../../context/AuthContext';

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  if (user?.role === 'SUPER_ADMIN') {
    return <SuperAdminSettingsPage />;
  }
  return <InstitutionSettingsPage />;
};

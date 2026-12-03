import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Radii, Shadows } from '../../theme/tokens';

interface BadgeProps {
  label: string;
  tone?: 'green' | 'blue' | 'amber' | 'rose' | 'slate';
}

const TONES = {
  green: { bg: Colors.emeraldSoft, text: Colors.emeraldDeep },
  blue: { bg: Colors.blueSoft, text: Colors.blueDeep },
  amber: { bg: Colors.amberSoft, text: '#92400E' },
  rose: { bg: Colors.roseSoft, text: '#9F1239' },
  slate: { bg: Colors.surfaceMuted, text: '#475569' },
};

export const Badge: React.FC<BadgeProps> = ({ label, tone = 'slate' }) => {
  const palette = TONES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.text, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

interface StatCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  badgeText?: string;
  tone?: 'green' | 'blue' | 'indigo' | 'amber';
}

const STAT_TONES = {
  green: { iconBg: Colors.emeraldTint, badge: 'green' as const },
  blue: { iconBg: Colors.blueTint, badge: 'blue' as const },
  indigo: { iconBg: Colors.indigoSoft, badge: 'blue' as const },
  amber: { iconBg: Colors.amberSoft, badge: 'amber' as const },
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon,
  badgeText,
  tone = 'green',
}) => {
  const t = STAT_TONES[tone];
  return (
    <View style={[styles.statCard, Shadows.soft]}>
      <View style={styles.statTop}>
        <View style={[styles.iconBox, { backgroundColor: t.iconBg }]}>{icon}</View>
        {badgeText ? <Badge label={badgeText} tone={t.badge} /> : null}
      </View>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statTitle} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  statCard: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.textPrimary,
    letterSpacing: -0.4,
  },
  statTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 3,
  },
});

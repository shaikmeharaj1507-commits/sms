import React, { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { Colors, Radii } from '../src/theme/tokens';

function ProductPreviewDevices() {
  return (
    <View style={styles.previewStage} accessibilityLabel="Preview of the Edu Sync web dashboard and mobile app">
      <View style={styles.laptopGroup}>
        <View style={styles.laptopFrame}>
          <View style={styles.browserBar}><View style={styles.browserDotRed} /><View style={styles.browserDotYellow} /><View style={styles.browserDotGreen} /><View style={styles.browserAddress} /></View>
          <View style={styles.webScreen}>
            <View style={styles.webSidebar}><Text style={styles.sidebarBrand}>E  Edu Sync</Text>{['Overview', 'Academics', 'Attendance', 'People', 'Reports'].map((label, index) => <Text key={label} style={[styles.sidebarItem, index === 0 && styles.sidebarActive]}>{label}</Text>)}</View>
            <View style={styles.webContent}>
              <Text style={styles.webEyebrow}>INSTITUTION WORKSPACE</Text><Text style={styles.webTitle}>School overview</Text>
              <View style={styles.webStats}>{['Students', 'Attendance', 'Classes'].map((label, index) => <View key={label} style={styles.webStat}><View style={[styles.statMark, index === 1 && styles.statMarkBlue, index === 2 && styles.statMarkAmber]} /><Text style={styles.statLabel}>{label}</Text><View style={styles.statLine} /></View>)}</View>
              <View style={styles.chartCard}><Text style={styles.chartTitle}>Campus activity</Text><View style={styles.chartBars}>{[20, 34, 25, 43, 31, 52, 38, 48, 28, 41].map((height, index) => <View key={index} style={[styles.chartBar, { height }]} />)}</View></View>
            </View>
          </View>
        </View>
        <View style={styles.laptopBase} /><View style={styles.laptopNotch} />
      </View>
      <View style={styles.phoneFrame}>
        <View style={styles.phoneSpeaker} /><Text style={styles.phoneTitle}>My day</Text>
        <View style={styles.phoneWelcome}><Text style={styles.phoneEyebrow}>STUDENT PORTAL</Text><Text style={styles.phoneWelcomeTitle}>Welcome back</Text><View style={styles.phoneLineLight} /></View>
        <View style={styles.phoneCard}><Text style={styles.phoneCardTitle}>Next on your timetable</Text><View style={styles.phoneLineBlue} /><View style={styles.phoneLine} /></View>
        <View style={styles.phoneCards}><View style={styles.phoneSmallCard}><View style={styles.phoneLineGreen} /><View style={styles.phoneLine} /></View><View style={styles.phoneSmallCard}><View style={styles.phoneLineAmber} /><View style={styles.phoneLine} /></View></View>
        <View style={styles.phoneNav}><View /><View /><View /></View>
      </View>
    </View>
  );
}

export default function IndexGate() {
  const { isAuthenticated, loading } = useAuth();
  const pulse = useRef(new Animated.Value(0.92)).current;
  const barWidth = useRef(new Animated.Value(0.25)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.04, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.94, duration: 750, useNativeDriver: true }),
      ])
    );
    loop.start();
    Animated.timing(barWidth, { toValue: 1, duration: 900, useNativeDriver: false }).start();
    return () => loop.stop();
  }, [barWidth, pulse]);

  if (loading) {
    const widthInterpolated = barWidth.interpolate({
      inputRange: [0, 1],
      outputRange: ['18%', '100%'],
    });

    return (
      <View style={styles.container}>
        <Animated.View style={[styles.logoRing, { transform: [{ scale: pulse }] }]}>
          <Image source={require('../assets/icon.png')} style={styles.logo} resizeMode="contain" />
        </Animated.View>
        <Text style={styles.title}>Edu Sync AI</Text>
        <Text style={styles.subtitle}>Multi-Tenant School &amp; College ERP</Text>
        <ProductPreviewDevices />

        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { width: widthInterpolated }]} />
        </View>
        <Text style={styles.caption}>Syncing campus portals &amp; live branding...</Text>
        <Text style={styles.poweredBy}>POWERED BY</Text>
        <Image source={require('../assets/superlink-watermark.png')} style={styles.teamMark} resizeMode="contain" accessibilityLabel="Superlink IT Services" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return <Redirect href="/(tabs)/dashboard" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.bgMain,
    paddingHorizontal: 28,
    gap: 10,
  },
  logoRing: {
    width: 92,
    height: 92,
    borderRadius: Radii.xl,
    backgroundColor: Colors.surface,
    borderWidth: 2,
    borderColor: Colors.emeraldSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    shadowColor: Colors.emeraldDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 6,
  },
  logo: {
    width: 66,
    height: 66,
    borderRadius: Radii.lg,
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: Colors.textPrimary,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.emeraldDeep,
  },
  progressTrack: {
    width: 210,
    height: 8,
    borderRadius: 999,
    backgroundColor: Colors.border,
    overflow: 'hidden',
    marginTop: 14,
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Colors.emeraldBrand,
  },
  caption: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 4,
  },
  poweredBy: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.8,
    color: Colors.textMuted,
    marginTop: 18,
  },
  teamMark: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#FFFFFF',
    marginTop: 4,
  },
  previewStage: { width: 290, height: 154, justifyContent: 'center', marginTop: 8, marginBottom: 2 },
  laptopGroup: { position: 'absolute', left: 0, top: 9, width: 250, height: 137 },
  laptopFrame: { width: 250, height: 121, overflow: 'hidden', borderWidth: 5, borderColor: '#1E293B', borderTopLeftRadius: 10, borderTopRightRadius: 10, backgroundColor: '#FFFFFF' },
  browserBar: { height: 13, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 5, backgroundColor: '#F1F5F9' },
  browserDotRed: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#FB7185' },
  browserDotYellow: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#FBBF24' },
  browserDotGreen: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#34D399' },
  browserAddress: { width: 72, height: 4, marginLeft: 5, borderRadius: 3, backgroundColor: '#FFFFFF' },
  webScreen: { flex: 1, flexDirection: 'row', backgroundColor: '#F7FAF8' },
  webSidebar: { width: 57, padding: 4, backgroundColor: '#123B31' },
  sidebarBrand: { marginBottom: 7, color: '#FFFFFF', fontSize: 5, fontWeight: '900' },
  sidebarItem: { marginBottom: 4, paddingVertical: 3, paddingHorizontal: 3, borderRadius: 3, color: '#D1FAE5', fontSize: 5 },
  sidebarActive: { backgroundColor: '#FFFFFF24', color: '#FFFFFF', fontWeight: '800' },
  webContent: { flex: 1, padding: 6 },
  webEyebrow: { color: '#94A3B8', fontSize: 4, fontWeight: '700', letterSpacing: 0.4 },
  webTitle: { marginTop: 2, color: '#1E293B', fontSize: 7, fontWeight: '900' },
  webStats: { flexDirection: 'row', gap: 4, marginTop: 6 },
  webStat: { flex: 1, padding: 4, borderRadius: 4, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F1F5F9' },
  statMark: { width: 7, height: 7, borderRadius: 2, backgroundColor: '#34D399' },
  statMarkBlue: { backgroundColor: '#60A5FA' },
  statMarkAmber: { backgroundColor: '#FBBF24' },
  statLabel: { marginTop: 3, color: '#475569', fontSize: 4, fontWeight: '700' },
  statLine: { height: 3, width: '75%', marginTop: 3, borderRadius: 2, backgroundColor: '#F1F5F9' },
  chartCard: { height: 42, marginTop: 5, padding: 4, borderRadius: 4, borderWidth: 1, borderColor: '#F1F5F9', backgroundColor: '#FFFFFF' },
  chartTitle: { color: '#475569', fontSize: 4, fontWeight: '800' },
  chartBars: { height: 29, flexDirection: 'row', alignItems: 'flex-end', gap: 4, paddingTop: 4 },
  chartBar: { flex: 1, borderTopLeftRadius: 2, borderTopRightRadius: 2, backgroundColor: '#6EE7B7' },
  laptopBase: { position: 'absolute', bottom: 8, left: -6, width: 262, height: 6, borderBottomLeftRadius: 7, borderBottomRightRadius: 7, backgroundColor: '#64748B' },
  laptopNotch: { position: 'absolute', bottom: 5, left: 98, width: 54, height: 3, borderBottomLeftRadius: 5, borderBottomRightRadius: 5, backgroundColor: '#94A3B8' },
  phoneFrame: { position: 'absolute', right: 0, bottom: 4, width: 72, height: 124, overflow: 'hidden', paddingHorizontal: 5, paddingTop: 13, borderWidth: 3, borderColor: '#1E293B', borderRadius: 15, backgroundColor: '#F7FAF8', elevation: 8 },
  phoneSpeaker: { position: 'absolute', top: 4, alignSelf: 'center', width: 16, height: 3, borderRadius: 3, backgroundColor: '#1E293B' },
  phoneTitle: { color: '#1E293B', fontSize: 6, fontWeight: '900' },
  phoneWelcome: { marginTop: 4, padding: 5, borderRadius: 5, backgroundColor: '#145A45' },
  phoneEyebrow: { color: '#D1FAE5', fontSize: 4, fontWeight: '700' },
  phoneWelcomeTitle: { marginTop: 2, color: '#FFFFFF', fontSize: 6, fontWeight: '900' },
  phoneLineLight: { width: '70%', height: 3, marginTop: 3, borderRadius: 2, backgroundColor: '#FFFFFF66' },
  phoneCard: { marginTop: 4, padding: 5, borderWidth: 1, borderColor: '#F1F5F9', borderRadius: 5, backgroundColor: '#FFFFFF' },
  phoneCardTitle: { color: '#475569', fontSize: 4, fontWeight: '800' },
  phoneLineBlue: { width: '80%', height: 3, marginTop: 4, borderRadius: 2, backgroundColor: '#BFDBFE' },
  phoneLine: { width: '55%', height: 3, marginTop: 3, borderRadius: 2, backgroundColor: '#F1F5F9' },
  phoneCards: { flexDirection: 'row', gap: 4, marginTop: 4 },
  phoneSmallCard: { flex: 1, height: 20, padding: 4, borderWidth: 1, borderColor: '#F1F5F9', borderRadius: 4, backgroundColor: '#FFFFFF' },
  phoneLineGreen: { width: '75%', height: 3, borderRadius: 2, backgroundColor: '#A7F3D0' },
  phoneLineAmber: { width: '75%', height: 3, borderRadius: 2, backgroundColor: '#FDE68A' },
  phoneNav: { position: 'absolute', bottom: 4, left: 11, right: 11, flexDirection: 'row', justifyContent: 'space-between' },
});

import React, { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { Colors, Radii } from '../src/theme/tokens';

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
});

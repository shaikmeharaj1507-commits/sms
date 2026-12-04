import React, { ComponentRef, RefObject, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { ComponentProps } from 'react';
import type { Tabs } from 'expo-router';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Colors } from '../../theme/tokens';

type TabsTabBarProp = NonNullable<ComponentProps<typeof Tabs>['tabBar']>;
export type MobileTabBarProps = Parameters<TabsTabBarProp>[0];

interface LiquidGlassTabBarProps extends MobileTabBarProps {
  blurTarget?: RefObject<ComponentRef<typeof View> | null>;
}

const HORIZONTAL_PADDING = 6;

export const LiquidGlassTabBar: React.FC<LiquidGlassTabBarProps> = ({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  blurTarget,
}) => {
  const routes = state.routes;
  const activeIndex = state.index;
  const tabCount = Math.max(1, routes.length);

  const [barWidth, setBarWidth] = useState(0);
  const slotWidth = barWidth > HORIZONTAL_PADDING * 2 ? (barWidth - HORIZONTAL_PADDING * 2) / tabCount : 0;

  // Viscous droplet lens animated values (all native driver compatible)
  const pillX = useRef(new Animated.Value(0)).current;
  const stretchX = useRef(new Animated.Value(1)).current;
  const stretchY = useRef(new Animated.Value(1)).current;
  const dropletScale = useRef(new Animated.Value(1)).current;
  const rippleScale = useRef(new Animated.Value(0.7)).current;
  const rippleOpacity = useRef(new Animated.Value(0)).current;
  const shimmerProgress = useRef(new Animated.Value(0)).current;

  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const hoveredIdxRef = useRef(activeIndex);
  const prevIndexRef = useRef(activeIndex);
  const slotWidthRef = useRef(slotWidth);
  slotWidthRef.current = slotWidth;

  // Per-tab focus spring progress
  const tabFocusAnims = useRef<Animated.Value[]>([]).current;
  while (tabFocusAnims.length < tabCount) {
    tabFocusAnims.push(new Animated.Value(tabFocusAnims.length === activeIndex ? 1 : 0));
  }

  // Continuous liquid glass light sweep across the floating dock
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerProgress, {
          toValue: 1,
          duration: 3600,
          useNativeDriver: true,
        }),
        Animated.delay(1400),
        Animated.timing(shimmerProgress, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [shimmerProgress]);

  // Trigger viscous droplet glide + elastic stretch whenever active tab changes
  useEffect(() => {
    if (slotWidth <= 0) return;

    const targetX = activeIndex * slotWidth;
    const distance = Math.abs(activeIndex - prevIndexRef.current);
    const hasChanged = prevIndexRef.current !== activeIndex;
    prevIndexRef.current = activeIndex;

    if (!isDraggingRef.current) {
      if (!hasChanged) {
        pillX.setValue(targetX);
      } else {
        const stretchPeak = Math.min(1.28, 1.12 + distance * 0.055);
        const squishMin = Math.max(0.86, 0.94 - distance * 0.025);

        rippleScale.setValue(0.65);
        rippleOpacity.setValue(0.55);

        Animated.parallel([
          Animated.spring(pillX, {
            toValue: targetX,
            tension: 210,
            friction: 17,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.parallel([
              Animated.timing(stretchX, {
                toValue: stretchPeak,
                duration: 120,
                useNativeDriver: true,
              }),
              Animated.timing(stretchY, {
                toValue: squishMin,
                duration: 120,
                useNativeDriver: true,
              }),
            ]),
            Animated.parallel([
              Animated.spring(stretchX, {
                toValue: 1,
                tension: 260,
                friction: 12,
                useNativeDriver: true,
              }),
              Animated.spring(stretchY, {
                toValue: 1,
                tension: 260,
                friction: 12,
                useNativeDriver: true,
              }),
            ]),
          ]),
          Animated.timing(rippleScale, {
            toValue: 1.2,
            duration: 380,
            useNativeDriver: true,
          }),
          Animated.timing(rippleOpacity, {
            toValue: 0,
            duration: 380,
            useNativeDriver: true,
          }),
        ]).start();
      }
    }

    routes.forEach((_, idx) => {
      Animated.spring(tabFocusAnims[idx], {
        toValue: idx === activeIndex ? 1 : 0,
        tension: 220,
        friction: 16,
        useNativeDriver: true,
      }).start();
    });
  }, [activeIndex, slotWidth, routes, pillX, stretchX, stretchY, rippleScale, rippleOpacity, tabFocusAnims]);

  const navigateToIndex = (idx: number) => {
    const route = routes[idx];
    if (!route) return;
    const event = emitter.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (!event.defaultPrevented && activeIndex !== idx) {
      if (Platform.OS !== 'web') {
        void Haptics.selectionAsync().catch(() => {});
      }
      navigateToTab(route.key);
    }
  };
  const navigateRef = useRef(navigateToIndex);
  navigateRef.current = navigateToIndex;

  // Interactive horizontal finger scrub across the liquid glass capsule
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderGrant: () => {
          const sw = slotWidthRef.current;
          if (sw <= 0) return;
          isDraggingRef.current = true;
          dragStartXRef.current = prevIndexRef.current * sw;
          hoveredIdxRef.current = prevIndexRef.current;
          Animated.parallel([
            Animated.spring(dropletScale, {
              toValue: 1.07,
              tension: 280,
              friction: 14,
              useNativeDriver: true,
            }),
            Animated.spring(stretchX, {
              toValue: 1.12,
              tension: 240,
              friction: 16,
              useNativeDriver: true,
            }),
          ]).start();
        },
        onPanResponderMove: (_, gesture) => {
          const sw = slotWidthRef.current;
          if (sw <= 0) return;
          const maxX = (tabCount - 1) * sw;
          const nextX = Math.max(0, Math.min(maxX, dragStartXRef.current + gesture.dx));
          pillX.setValue(nextX);

          const nearestIdx = Math.max(0, Math.min(tabCount - 1, Math.round(nextX / sw)));
          if (nearestIdx !== hoveredIdxRef.current) {
            hoveredIdxRef.current = nearestIdx;
            if (Platform.OS !== 'web') {
              void Haptics.selectionAsync().catch(() => {});
            }
          }
        },
        onPanResponderRelease: () => {
          const sw = slotWidthRef.current;
          isDraggingRef.current = false;
          const targetIdx = hoveredIdxRef.current;
          Animated.parallel([
            Animated.spring(dropletScale, {
              toValue: 1,
              tension: 220,
              friction: 15,
              useNativeDriver: true,
            }),
            Animated.spring(stretchX, {
              toValue: 1,
              tension: 240,
              friction: 14,
              useNativeDriver: true,
            }),
            Animated.spring(pillX, {
              toValue: targetIdx * sw,
              tension: 220,
              friction: 17,
              useNativeDriver: true,
            }),
          ]).start();

          if (targetIdx !== prevIndexRef.current) {
            navigateRef.current(targetIdx);
          }
        },
        onPanResponderTerminate: () => {
          const sw = slotWidthRef.current;
          isDraggingRef.current = false;
          Animated.parallel([
            Animated.spring(dropletScale, { toValue: 1, useNativeDriver: true }),
            Animated.spring(stretchX, { toValue: 1, useNativeDriver: true }),
            Animated.spring(pillX, { toValue: prevIndexRef.current * sw, useNativeDriver: true }),
          ]).start();
        },
      }),
    [tabCount, dropletScale, stretchX, pillX]
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const nextW = e.nativeEvent.layout.width;
    if (Math.abs(nextW - barWidth) > 0.5) {
      setBarWidth(nextW);
    }
  };

  const shimmerTranslateX = shimmerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-160, Math.max(360, barWidth + 140)],
  });

  const bottomOffset = Math.max(12, insets.bottom + 4);

  return (
    <View style={[styles.dockWrapper, { bottom: bottomOffset }]} pointerEvents="box-none">
      <View
        onLayout={handleLayout}
        style={styles.glassOuterShell}
        {...panResponder.panHandlers}
      >
        {/* Real Hardware Frosted Glass Backdrop */}
        <BlurView
          intensity={Platform.OS === 'ios' ? 72 : 82}
          tint="systemChromeMaterialLight"
          blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined}
          blurTarget={Platform.OS === 'android' ? blurTarget : undefined}
          style={StyleSheet.absoluteFill}
        />

        {/* Iridescent Refractive Glass Tint Layer */}
        <LinearGradient
          colors={[
            'rgba(255, 255, 255, 0.72)',
            'rgba(236, 253, 245, 0.54)',
            'rgba(219, 234, 254, 0.48)',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        {/* Moving Diagonal Specular Glass Light Sweep */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.shimmerBeam,
            {
              transform: [{ translateX: shimmerTranslateX }, { skewX: '-22deg' }],
            },
          ]}
        >
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        {/* Outer Specular Rim Highlight */}
        <View pointerEvents="none" style={styles.rimHighlight} />

        {/* Viscous Gliding Liquid Glass Active Lens */}
        {slotWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.liquidLensSlot,
              {
                width: slotWidth,
                transform: [
                  { translateX: pillX },
                  { scaleX: Animated.multiply(stretchX, dropletScale) },
                  { scaleY: Animated.multiply(stretchY, dropletScale) },
                ],
              },
            ]}
          >
            {/* Landing Specular Caustic Ripple */}
            <Animated.View
              style={[
                styles.rippleRing,
                {
                  opacity: rippleOpacity,
                  transform: [{ scale: rippleScale }],
                },
              ]}
            />

            {/* Refractive Convex Droplet Pill */}
            <LinearGradient
              colors={[
                'rgba(255, 255, 255, 0.96)',
                'rgba(220, 252, 231, 0.82)',
                'rgba(191, 219, 254, 0.68)',
              ]}
              start={{ x: 0.15, y: 0 }}
              end={{ x: 0.85, y: 1 }}
              style={styles.liquidLensBody}
            >
              {/* Top Convex Specular Glint */}
              <View style={styles.lensTopGlint} />
            </LinearGradient>
          </Animated.View>
        )}

        {/* Interactive Tab Buttons */}
        <View style={styles.tabsRow}>
          {routes.map((route, idx) => {
            const { options } = descriptors[route.key];
            const isFocused = idx === activeIndex;
            const label =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : options.title || route.name;

            const focusAnim = tabFocusAnims[idx];
            const iconTranslateY = focusAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -1.5],
            });
            const iconScale = focusAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.96, 1.1],
            });

            const color = isFocused ? Colors.emeraldDeep : Colors.textSecondary;

            return (
              <Pressable
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel || label}
                onPress={() => navigateToIndex(idx)}
                onLongPress={() =>
                  emitter.emit({ type: 'tabLongPress', target: route.key })
                }
                style={({ pressed }) => [
                  styles.tabButton,
                  pressed && styles.tabPressed,
                ]}
              >
                <Animated.View
                  style={{
                    transform: [{ translateY: iconTranslateY }, { scale: iconScale }],
                  }}
                >
                  {options.tabBarIcon
                    ? options.tabBarIcon({ focused: isFocused, color, size: 22 })
                    : null}
                </Animated.View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    {
                      color: isFocused ? Colors.emeraldDeep : Colors.textSecondary,
                      fontWeight: isFocused ? '800' : '600',
                    },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  dockWrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    alignItems: 'center',
    zIndex: 50,
  },
  glassOuterShell: {
    width: '100%',
    height: 66,
    borderRadius: 33,
    overflow: 'hidden',
    justifyContent: 'center',
    paddingHorizontal: HORIZONTAL_PADDING,
    backgroundColor: Platform.OS === 'android' ? 'rgba(248, 252, 250, 0.78)' : 'rgba(255, 255, 255, 0.35)',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.88)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 14,
  },
  shimmerBeam: {
    position: 'absolute',
    top: -12,
    bottom: -12,
    width: 90,
  },
  rimHighlight: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 33,
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.96)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(22, 163, 74, 0.16)',
  },
  liquidLensSlot: {
    position: 'absolute',
    left: HORIZONTAL_PADDING,
    top: 5,
    bottom: 5,
    paddingHorizontal: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rippleRing: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: 'rgba(22, 163, 74, 0.35)',
    backgroundColor: 'rgba(220, 252, 231, 0.25)',
  },
  liquidLensBody: {
    width: '100%',
    height: '100%',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    overflow: 'hidden',
    shadowColor: '#16A34A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4,
  },
  lensTopGlint: {
    position: 'absolute',
    top: 2,
    left: 14,
    right: 14,
    height: 3,
    borderRadius: 99,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  tabButton: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 2,
  },
  tabPressed: {
    opacity: 0.78,
  },
  tabLabel: {
    fontSize: 10.5,
    letterSpacing: -0.1,
  },
});

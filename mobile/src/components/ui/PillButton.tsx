import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Colors, Radii } from '../../theme/tokens';

interface PillButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'green' | 'blue' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}

export const PillButton: React.FC<PillButtonProps> = ({
  label,
  onPress,
  variant = 'green',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  style,
}) => {
  const isDisabled = disabled || loading;

  const variantStyle =
    variant === 'green'
      ? styles.green
      : variant === 'blue'
      ? styles.blue
      : variant === 'danger'
      ? styles.danger
      : variant === 'outline'
      ? styles.outline
      : styles.ghost;

  const textColor =
    variant === 'outline' || variant === 'ghost' ? Colors.textPrimary : '#FFFFFF';

  const sizeStyle =
    size === 'sm' ? styles.sm : size === 'lg' ? styles.lg : styles.md;

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      disabled={isDisabled}
      style={[styles.base, sizeStyle, variantStyle, isDisabled && styles.disabled, style]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <View style={styles.content}>
          {icon ? <View>{icon}</View> : null}
          <Text style={[styles.label, { color: textColor }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sm: {
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  md: {
    minHeight: 44,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  lg: {
    minHeight: 50,
    paddingHorizontal: 22,
    paddingVertical: 13,
  },
  green: {
    backgroundColor: Colors.emeraldBrand,
  },
  blue: {
    backgroundColor: Colors.blueBrand,
  },
  danger: {
    backgroundColor: Colors.roseBrand,
  },
  outline: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  disabled: {
    opacity: 0.55,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.1,
  },
});

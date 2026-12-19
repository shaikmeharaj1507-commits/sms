import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
  pulseOnChange?: boolean;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  duration = 480,
  prefix = '',
  suffix = '',
  decimals = 0,
  className = '',
  pulseOnChange = false,
}) => {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const [popKey, setPopKey] = useState<number>(0);
  const currentRef = useRef<number>(value);

  useEffect(() => {
    const startVal = currentRef.current;
    const endVal = Number.isFinite(value) ? value : 0;
    if (startVal === endVal) return;

    if (pulseOnChange) {
      setPopKey((k) => k + 1);
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startVal + (endVal - startVal) * eased;
      currentRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = endVal;
        setDisplayValue(endVal);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, duration, pulseOnChange]);

  const formatted =
    decimals > 0
      ? displayValue.toLocaleString('en-IN', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
      : Math.round(displayValue).toLocaleString('en-IN');

  if (!pulseOnChange) {
    return (
      <span className={`tabular-nums ${className}`}>
        {prefix}
        {formatted}
        {suffix}
      </span>
    );
  }

  return (
    <motion.span
      key={popKey}
      initial={{ scale: 1.045 }}
      animate={{ scale: 1 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={`inline-block tabular-nums ${className}`}
    >
      {prefix}
      {formatted}
      {suffix}
    </motion.span>
  );
};

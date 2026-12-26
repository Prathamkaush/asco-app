import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, View } from 'react-native';
import { colors } from './ui';
import { useT } from '../locales/i18n';
// A flat moving highlight, without gradients. Reduced-motion users get static placeholders.
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  const [progress] = useState(() => new Animated.Value(0));
  const [motion, setMotion] = useState(false);
  const [width, setWidth] = useState(320);
  const t = useT();
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (active) setMotion(!reduced);
    });
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduced) =>
      setMotion(!reduced),
    );
    return () => {
      active = false;
      listener.remove();
    };
  }, []);
  useEffect(() => {
    progress.setValue(0);
    if (!motion) return;
    const loop = Animated.loop(
      Animated.timing(progress, { toValue: 1, duration: 1400, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [motion, progress]);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={t('Loading records')}
      accessibilityState={{ busy: true }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ backgroundColor: '#FFFFFF', overflow: 'hidden' }}
    >
      {Array.from({ length: rows }, (_, i) => (
        <View
          key={i}
          importantForAccessibility="no-hide-descendants"
          style={{
            height: 112,
            padding: 16,
            gap: 16,
            borderBottomWidth: 1,
            borderColor: colors.border,
          }}
        >
          <View style={{ flexDirection: 'row', gap: 24, alignItems: 'center' }}>
            <View style={{ height: 16, flex: 1, backgroundColor: colors.border }} />
            <View style={{ width: 56, height: 24, backgroundColor: colors.bg }} />
          </View>
          <View style={{ height: 12, width: '64%', backgroundColor: colors.bg }} />
          <View style={{ height: 12, width: '40%', backgroundColor: colors.bg }} />
        </View>
      ))}
      {motion && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            width: 72,
            backgroundColor: '#FFFFFF',
            opacity: 0.5,
            transform: [
              {
                translateX: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-72, width + 72],
                }),
              },
            ],
          }}
        />
      )}
    </View>
  );
}

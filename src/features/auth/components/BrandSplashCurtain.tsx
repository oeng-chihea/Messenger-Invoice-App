import { StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';

interface BrandSplashCurtainProps {
  visible: boolean;
  curtainStyle: AnimatedStyle<ViewStyle>;
  taglineStyle: AnimatedStyle<ViewStyle>;
}

export function BrandSplashCurtain({
  visible,
  curtainStyle,
  taglineStyle,
}: BrandSplashCurtainProps) {
  const { height } = useWindowDimensions();

  if (!visible) {
    return null;
  }

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.curtain, curtainStyle]}>

      <Animated.View style={[styles.taglineWrap, { top: height * 0.5 + 106 }, taglineStyle]}>
        <Text style={styles.taglineText}>GENT HOME SYSTEM</Text>
        <View style={styles.taglineBar} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  curtain: {
    backgroundColor: '#525D68',
    alignItems: 'center',
    overflow: 'hidden',
  },
  slateGlow: {
    position: 'absolute',
    width: 380,
    height: 380,
    borderRadius: 190,
    backgroundColor: 'rgba(118, 132, 146, 0.34)',
  },
  goldGlow: {
    position: 'absolute',
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: 'rgba(212, 161, 59, 0.14)',
  },
  taglineWrap: {
    position: 'absolute',
    alignItems: 'center',
  },
  taglineText: {
    color: 'rgba(255, 255, 255, 0.88)',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 3.4,
  },
  taglineBar: {
    marginTop: 10,
    width: 34,
    height: 2,
    borderRadius: 999,
    backgroundColor: '#D4A13B',
  },
});

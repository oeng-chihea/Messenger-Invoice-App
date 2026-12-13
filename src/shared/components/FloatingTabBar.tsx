import { memo, useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { type BottomTabBarProps } from 'expo-router/js-tabs';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Fonts } from '@/shared/constants/theme';
import { useTheme } from '@/shared/hooks/use-theme';

type TabIconConfig = {
  active: SymbolViewProps['name'];
  inactive: SymbolViewProps['name'];
};

// Add new tab icons here when adding routes under src/app/(tabs)/
const TAB_ICONS: Record<string, TabIconConfig> = {
  index: {
    active: { ios: 'house.fill', android: 'home', web: 'home' },
    inactive: { ios: 'house', android: 'home', web: 'home' },
  },
  products: {
    active: { ios: 'shippingbox.fill', android: 'inventory_2', web: 'inventory_2' },
    inactive: { ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' },
  },
  combos: {
    active: { ios: 'gift.fill', android: 'redeem', web: 'redeem' },
    inactive: { ios: 'gift', android: 'redeem', web: 'redeem' },
  },
};

const PILL_INSET = 6;
const CENTER_SLOT_WIDTH = 60;
const SPRING_CONFIG = { damping: 20, stiffness: 220, mass: 0.8 };

export const FLOATING_TAB_BAR_HEIGHT = 76;

type TabItemProps = {
  routeName: string;
  label: string;
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
};

const TabItem = memo(function TabItem({
  routeName,
  label,
  isFocused,
  onPress,
  onLongPress,
}: TabItemProps) {
  const theme = useTheme();
  const scale = useSharedValue(1);
  const iconTranslateY = useSharedValue(isFocused ? -1.5 : 0);

  useEffect(() => {
    iconTranslateY.value = withSpring(isFocused ? -1.5 : 0, SPRING_CONFIG);
  }, [isFocused, iconTranslateY]);

  const itemStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: iconTranslateY.value }],
  }));

  const icon = TAB_ICONS[routeName] ?? TAB_ICONS.index;
  const tintColor = isFocused ? theme.text : theme.textSecondary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => {
        scale.value = withTiming(0.94, { duration: 90 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, SPRING_CONFIG);
      }}
      style={styles.tabPressable}>
      <Animated.View style={[styles.tabContent, itemStyle]}>
        <Animated.View style={iconStyle}>
          <SymbolView
            name={isFocused ? icon.active : icon.inactive}
            size={22}
            tintColor={tintColor}
            weight={isFocused ? 'semibold' : 'regular'}
          />
        </Animated.View>
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            { color: tintColor, fontWeight: isFocused ? '600' : '500' },
          ]}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
});

type FloatingTabBarProps = BottomTabBarProps & {
  onCenterAction: () => void;
};

export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  onCenterAction,
}: FloatingTabBarProps) {
  const theme = useTheme();
  const [barWidth, setBarWidth] = useState(0);
  const hasInitialized = useRef(false);


 // navigation tab
  const tabCount = state.routes.length;
  const midIndex = Math.ceil(tabCount / 2);
  const leftRoutes = state.routes.slice(0, midIndex);
  const rightRoutes = state.routes.slice(midIndex);
//end

  const sideWidth =
    tabCount > 0 ? Math.max(barWidth - PILL_INSET * 2 - CENTER_SLOT_WIDTH, 0) / 2 : 0;
  const leftTabWidth = leftRoutes.length > 0 ? sideWidth / leftRoutes.length : 0;
  const rightTabWidth = rightRoutes.length > 0 ? sideWidth / rightRoutes.length : 0;

  const translateX = useSharedValue(0);
  const pillWidth = useSharedValue(0);

  useEffect(() => {
    if (sideWidth <= 0) return;

    const isRight = state.index >= midIndex;
    const targetWidth = isRight ? rightTabWidth : leftTabWidth;
    const targetX = isRight
      ? sideWidth + CENTER_SLOT_WIDTH + (state.index - midIndex) * rightTabWidth
      : state.index * leftTabWidth;

    if (!hasInitialized.current) {
      translateX.value = targetX;
      pillWidth.value = targetWidth;
      hasInitialized.current = true;
    } else {
      translateX.value = withSpring(targetX, SPRING_CONFIG);
      pillWidth.value = withSpring(targetWidth, SPRING_CONFIG);
    }
  }, [state.index, sideWidth, leftTabWidth, rightTabWidth, midIndex, translateX, pillWidth]);

  const pillStyle = useAnimatedStyle(() => ({
    width: pillWidth.value,
    transform: [{ translateX: translateX.value }],
  }));

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth !== barWidth) {
      setBarWidth(nextWidth);
    }
  };

  const renderTab = (route: (typeof state.routes)[number], index: number) => {
    const { options } = descriptors[route.key];
    const label =
      typeof options.tabBarLabel === 'string'
        ? options.tabBarLabel
        : options.title ?? route.name;
    const isFocused = state.index === index;

    const handlePress = () => {
      const event = emitter.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });
      if (!isFocused && !event.defaultPrevented) {
        navigateToTab(route.key);
      }
    };

    const handleLongPress = () => {
      emitter.emit({ type: 'tabLongPress', target: route.key });
    };

    return (
      <TabItem
        key={route.key}
        routeName={route.name}
        label={label}
        isFocused={isFocused}
        onPress={handlePress}
        onLongPress={handleLongPress}
      />
    );
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View
        onLayout={handleLayout}
        style={[
          styles.bar,
          {
            backgroundColor: theme.background,
            borderColor: theme.backgroundElement,
          },
        ]}>
        {sideWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activePill,
              { backgroundColor: theme.backgroundElement },
              pillStyle,
            ]}
          />
        )}

        <View style={styles.tabGroup}>
          {leftRoutes.map((route, i) => renderTab(route, i))}
        </View>

        <View style={styles.centerSlot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add Product"
            onPress={onCenterAction}
            style={[styles.centerBtn, { backgroundColor: theme.text }]}>
            <SymbolView
              name={{ ios: 'plus', android: 'add', web: 'add' }}
              size={22}
              tintColor={theme.background}
              weight="bold"
            />
          </Pressable>
        </View>

        <View style={styles.tabGroup}>
          {rightRoutes.map((route, i) => renderTab(route, midIndex + i))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  bar: {
    width: '100%',
    maxWidth: 420,
    height: 64,
    borderRadius: 24,
    padding: PILL_INSET,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
      },
      android: {
        elevation: 8,
      },
      web: {
        boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.10)',
      },
    }),
  },
  activePill: {
    position: 'absolute',
    left: PILL_INSET,
    top: PILL_INSET,
    bottom: PILL_INSET,
    borderRadius: 18,
  },
  tabGroup: {
    flex: 1,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  centerSlot: {
    width: CENTER_SLOT_WIDTH,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPressable: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: {
    fontSize: 11,
    fontFamily: Fonts?.sans,
    letterSpacing: 0.1,
  },
});

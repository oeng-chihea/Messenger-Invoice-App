import { useCallback, useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const HERO_SPRING = { damping: 20, stiffness: 115, mass: 0.95 } as const;
const CASCADE_SPRING = { damping: 19, stiffness: 145, mass: 0.85 } as const;
const CURTAIN_EASING = Easing.bezier(0.65, 0, 0.25, 1);

const ACT2_DELAY = 900;
const ACT3_DELAY = 1200;
const STAGGER_MS = 70;

function useRevealStyle(progress: SharedValue<number>) {
  return useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [22, 0], Extrapolation.CLAMP) },
    ],
  }));
}

export function useLoginHeroAnimation() {
  const { height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [introDone, setIntroDone] = useState(() => Boolean(reducedMotion));

  const centerOffsetY = Math.min(Math.max(height * 0.21, 145), 205);
  const initialProgress = reducedMotion ? 1 : 0;

  const curtain = useSharedValue(initialProgress);
  const tagline = useSharedValue(0);
  const logoOpacity = useSharedValue(initialProgress);
  const logoScale = useSharedValue(reducedMotion ? 1 : 0.68);
  const logoY = useSharedValue(reducedMotion ? 0 : centerOffsetY);
  const focus = useSharedValue(0);
  const introRing = useSharedValue(0);
  const sheen = useSharedValue(0);
  const ambient = useSharedValue(initialProgress);

  const title = useSharedValue(initialProgress);
  const subtitle = useSharedValue(initialProgress);
  const username = useSharedValue(initialProgress);
  const password = useSharedValue(initialProgress);
  const submit = useSharedValue(initialProgress);

  const submitScale = useSharedValue(1);
  const shakeX = useSharedValue(0);

  const markIntroDone = useCallback(() => {
    setIntroDone(true);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setIntroDone(true);
      return;
    }

    logoOpacity.value = withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) });
    logoScale.value = withSpring(1.52, { damping: 15, stiffness: 130, mass: 0.9 });

    tagline.value = withDelay(
      180,
      withSequence(
        withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }),
        withDelay(320, withTiming(0, { duration: 220, easing: Easing.in(Easing.cubic) })),
      ),
    );

    introRing.value = withDelay(
      160,
      withTiming(1, { duration: 960, easing: Easing.out(Easing.cubic) }),
    );

    sheen.value = withDelay(
      240,
      withSequence(
        withTiming(1, { duration: 880, easing: Easing.inOut(Easing.cubic) }),
        withDelay(
          2600,
          withRepeat(
            withSequence(
              withTiming(0, { duration: 0 }),
              withTiming(1, { duration: 950, easing: Easing.inOut(Easing.cubic) }),
              withDelay(4600, withTiming(1, { duration: 0 })),
            ),
            -1,
            false,
          ),
        ),
      ),
    );

    curtain.value = withDelay(
      ACT2_DELAY,
      withTiming(1, { duration: 680, easing: CURTAIN_EASING }, (finished) => {
        if (finished) {
          scheduleOnRN(markIntroDone);
        }
      }),
    );

    logoY.value = withDelay(ACT2_DELAY, withSpring(0, HERO_SPRING));
    logoScale.value = withDelay(ACT2_DELAY, withSpring(1, HERO_SPRING));
    ambient.value = withDelay(
      ACT2_DELAY + 220,
      withTiming(1, { duration: 650, easing: Easing.out(Easing.quad) }),
    );

    const cascadeItems = [title, subtitle, username, password, submit];
    cascadeItems.forEach((item, index) => {
      item.value = withDelay(ACT3_DELAY + index * STAGGER_MS, withSpring(1, CASCADE_SPRING));
    });

    const allValues = [
      curtain,
      tagline,
      logoOpacity,
      logoScale,
      logoY,
      focus,
      introRing,
      sheen,
      ambient,
      title,
      subtitle,
      username,
      password,
      submit,
      submitScale,
      shakeX,
    ];

    return () => {
      allValues.forEach(cancelAnimation);
    };
  }, [
    ambient,
    curtain,
    focus,
    introRing,
    logoOpacity,
    logoScale,
    logoY,
    markIntroDone,
    password,
    reducedMotion,
    shakeX,
    sheen,
    submit,
    submitScale,
    subtitle,
    tagline,
    title,
    username,
  ]);

  const setFieldFocused = useCallback(
    (focused: boolean) => {
      if (reducedMotion) return;
      focus.value = withSpring(focused ? 1 : 0, { damping: 22, stiffness: 180 });
    },
    [focus, reducedMotion],
  );

  const setSubmitPressed = useCallback(
    (pressed: boolean) => {
      if (reducedMotion) return;
      submitScale.value = withSpring(pressed ? 0.965 : 1, { damping: 18, stiffness: 320 });
    },
    [reducedMotion, submitScale],
  );

  const triggerErrorShake = useCallback(() => {
    if (reducedMotion) return;
    shakeX.value = withSequence(
      withTiming(-10, { duration: 55 }),
      withTiming(9, { duration: 55 }),
      withTiming(-7, { duration: 55 }),
      withTiming(5, { duration: 55 }),
      withTiming(-2, { duration: 50 }),
      withTiming(0, { duration: 50 }),
    );
  }, [reducedMotion, shakeX]);

  const curtainStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(curtain.value, [0, 1], [0, -(height + 64)], Extrapolation.CLAMP) },
    ],
    opacity: interpolate(curtain.value, [0, 0.85, 1], [1, 0.96, 0.85], Extrapolation.CLAMP),
  }));

  const taglineStyle = useAnimatedStyle(() => ({
    opacity: tagline.value,
    transform: [{ translateY: interpolate(tagline.value, [0, 1], [10, 0], Extrapolation.CLAMP) }],
  }));

  const logoStageStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [
      { translateY: logoY.value + interpolate(focus.value, [0, 1], [0, -4]) },
      { scale: logoScale.value * interpolate(focus.value, [0, 1], [1, 0.88]) },
    ],
  }));

  const introRingStyle = useAnimatedStyle(() => ({
    opacity: interpolate(introRing.value, [0, 0.15, 1], [0, 0.72, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(introRing.value, [0, 1], [0.88, 1.85], Extrapolation.CLAMP) }],
  }));

  const sheenStyle = useAnimatedStyle(() => ({
    opacity: interpolate(sheen.value, [0, 0.18, 0.82, 1], [0, 0.65, 0.65, 0], Extrapolation.CLAMP),
    transform: [
      { translateX: interpolate(sheen.value, [0, 1], [-120, 190], Extrapolation.CLAMP) },
      { skewX: '-24deg' },
    ],
  }));

  const ambientAuraStyle = useAnimatedStyle(() => ({
    opacity: ambient.value,
  }));

  const titleStyle = useRevealStyle(title);
  const subtitleStyle = useRevealStyle(subtitle);
  const usernameFieldStyle = useRevealStyle(username);
  const passwordFieldStyle = useRevealStyle(password);

  const submitButtonStyle = useAnimatedStyle(() => ({
    opacity: submit.value,
    transform: [
      { translateY: interpolate(submit.value, [0, 1], [22, 0], Extrapolation.CLAMP) },
      { scale: submitScale.value },
    ],
  }));

  const formShakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  return {
    introDone,
    curtainStyle,
    taglineStyle,
    logoStageStyle,
    introRingStyle,
    sheenStyle,
    ambientAuraStyle,
    titleStyle,
    subtitleStyle,
    usernameFieldStyle,
    passwordFieldStyle,
    submitButtonStyle,
    formShakeStyle,
    setFieldFocused,
    setSubmitPressed,
    triggerErrorShake,
  };
}

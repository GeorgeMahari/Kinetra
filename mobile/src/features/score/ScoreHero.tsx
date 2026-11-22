/**
 * The Physical Score on the trail-head panel: the number, and a ridge from 0 to 100 with one waypoint
 * at the score. On arrival the waypoint walks up the ridge while the number counts (one moment,
 * ≈ 0.7 s); under Reduce Motion both appear at once. The change since last time is a signed number
 * in a neutral chip: it never turns green or red (DESIGN.md, the no-verdict colour rule).
 */
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import type { PhysicalScore } from '@/api/score';
import { AnimatedNumber } from '@/components/data/AnimatedNumber';
import { AppText } from '@/design-system/AppText';
import { useTheme } from '@/design-system/ThemeProvider';
import { formatDate } from '@/features/score/format';

const MARK = 18;

function Ridge({ value }: { value: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const k = useSharedValue(reduced ? value / 100 : 0);
  const width = useSharedValue(0);
  useEffect(() => {
    k.value = reduced ? value / 100 : withTiming(value / 100, { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [value, reduced, k]);
  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: k.value * width.value - MARK / 2 }] }));
  const walked = useAnimatedStyle(() => ({ width: k.value * width.value }));
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ height: MARK, justifyContent: 'center' }}
      onLayout={(e) => {
        width.value = e.nativeEvent.layout.width;
      }}
    >
      <View style={{ height: 2, borderRadius: 1, backgroundColor: colors.onShellMuted, opacity: 0.45 }} />
      <Animated.View
        style={[{ position: 'absolute', left: 0, height: 2, borderRadius: 1, backgroundColor: colors.onShell }, walked]}
      />
      {[0, 50, 100].map((tick) => (
        <View
          key={tick}
          style={{
            position: 'absolute',
            left: `${tick}%`,
            marginLeft: tick === 100 ? -2 : tick === 0 ? 0 : -1,
            width: 2,
            height: 8,
            backgroundColor: colors.onShellMuted,
          }}
        />
      ))}
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            width: MARK,
            height: MARK,
            borderRadius: MARK / 2,
            backgroundColor: colors.plate,
            borderWidth: 4,
            borderColor: colors.onShell,
          },
          marker,
        ]}
      />
    </View>
  );
}

export function ScoreHero({ data }: { data: PhysicalScore }) {
  const { t, i18n } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  const lang = i18n.resolvedLanguage ?? 'en';
  const score = data.score;

  return (
    <View
      testID="score-hero"
      style={{ backgroundColor: colors.shell, borderRadius: radius.xl, padding: spacing.xl, gap: spacing.lg }}
    >
      <AppText variant="heading" color="onShell">
        {t('score.title')}
      </AppText>

      {score === null ? (
        <View style={{ gap: spacing.sm }}>
          <AppText variant="title" color="onShell">
            {t('score.noScoreTitle')}
          </AppText>
          <AppText variant="body" color="onShellMuted">
            {t('score.noScoreBody')}
          </AppText>
        </View>
      ) : (
        <>
          <View
            accessible
            accessibilityLabel={`${t('score.title')}: ${score} ${t('score.outOf')}`}
            style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm }}
          >
            <AnimatedNumber
              testID="score-value"
              value={score}
              format={(v) => String(Math.round(v))}
              color="onShell"
              style={{ fontSize: 72, lineHeight: 76, letterSpacing: -2.4 }}
            />
            <AppText variant="label" color="onShellMuted" style={{ marginBottom: spacing.md }}>
              {t('score.outOf')}
            </AppText>
          </View>
          <Ridge value={score} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm }}>
            {data.change !== null && data.previous ? (
              <View
                testID="score-change"
                style={{
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.xs,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: colors.onShellMuted,
                }}
              >
                <AppText variant="label" color="onShell" style={{ fontVariant: ['tabular-nums'] }}>
                  {t('score.change', {
                    sign: data.change > 0 ? '+' : data.change < 0 ? '−' : '±',
                    value: Math.abs(data.change),
                    date: formatDate(data.previous.as_of, lang),
                  })}
                </AppText>
              </View>
            ) : null}
            {data.last_tested_at ? (
              <AppText variant="caption" color="onShellMuted">
                {t('score.tested', { date: formatDate(data.last_tested_at, lang) })}
              </AppText>
            ) : null}
          </View>
        </>
      )}
    </View>
  );
}

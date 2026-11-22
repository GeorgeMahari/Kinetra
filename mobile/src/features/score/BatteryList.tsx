/**
 * The first-run tests as a checklist: the person doing a test on its trail sign, its name and time,
 * and a tick once it is done. Any row opens that test's instructions.
 */
import { router } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { BatteryItem, PhysicalScore } from '@/api/score';
import { Pictogram } from '@/components/brand/Pictogram';
import { AppText } from '@/design-system/AppText';
import { Icon } from '@/design-system/Icon';
import { PressableScale } from '@/design-system/motion';
import { useTheme } from '@/design-system/ThemeProvider';

import { TEST_MINUTES } from './areas';

export function BatteryList({ items }: { items: BatteryItem[] }) {
  const { t } = useTranslation();
  const { colors, spacing, radius, elevation } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        overflow: 'hidden',
        ...elevation.card,
      }}
    >
      {items.map((b, i) => {
        const name = t(`assess.tests.${b.test_code}.name`);
        const minutes = TEST_MINUTES[b.test_code];
        return (
          <PressableScale
            key={b.test_code}
            testID={`battery-${b.test_code}`}
            accessibilityRole="button"
            accessibilityLabel={b.done ? `${name}. ${t('start.done')}` : name}
            accessibilityState={{ checked: b.done }}
            highlight={{ base: colors.surface, active: colors.brandSoft }}
            onPress={() => router.push({ pathname: '/test/[code]', params: { code: b.test_code } })}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
              paddingVertical: spacing.md,
              paddingHorizontal: spacing.lg,
              borderTopWidth: i === 0 ? 0 : 1,
              borderTopColor: colors.border,
            }}
          >
            <Pictogram name={b.test_code} size={40} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="label" style={b.done ? { color: colors.textMuted } : undefined}>
                {name}
              </AppText>
              {minutes ? (
                <AppText variant="caption" color="textMuted">
                  {t('start.minutes', { count: minutes })}
                </AppText>
              ) : null}
            </View>
            {b.done ? (
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.progress,
                }}
              >
                <Icon name="check" size={16} color={colors.onBrand} />
              </View>
            ) : (
              <Icon name="chevronRight" size={20} color={colors.brandText} />
            )}
          </PressableScale>
        );
      })}
    </View>
  );
}

/**
 * The tests of the current round. Before the first score: those not done yet. Once there is a score,
 * a retest round: a test counts as done until it is due again.
 */
export function roundItems(score: PhysicalScore): BatteryItem[] {
  if (!score.complete) return score.battery;
  return score.battery.map((b) => ({ ...b, done: !b.due }));
}

/** The first test still to do, or null when all are done. */
export function nextBatteryTest(items: BatteryItem[], after?: string): BatteryItem | null {
  const todo = items.filter((b) => !b.done && b.test_code !== after);
  return todo[0] ?? null;
}

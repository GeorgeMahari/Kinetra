/**
 * What the Physical Score is made of: one row per area, led by its blaze. A rated area shows its
 * 0–100 figure and a bar in data ink inside a sunken well; an area no norm covers, or not measured
 * yet, is neutral grey with a dashed outline (never a low value).
 */
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { AreaScore } from '@/api/score';
import { DimensionIcon } from '@/components/brand/DimensionIcon';
import { AppText } from '@/design-system/AppText';
import { useTheme } from '@/design-system/ThemeProvider';

import { AREA_DIMENSION } from './areas';

function Bar({ value }: { value: number }) {
  const { colors, radius } = useTheme();
  return (
    <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceSunken, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(2, value)}%`, height: '100%', borderRadius: radius.pill, backgroundColor: colors.dataInk }} />
    </View>
  );
}

function Row({ a, last }: { a: AreaScore; last: boolean }) {
  const { t } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  const rated = a.score !== null;
  const status = rated ? String(a.score) : t(a.status === 'not_rated' ? 'score.notRated' : 'score.notMeasured');
  return (
    <View
      testID={`area-${a.area}`}
      accessible
      accessibilityLabel={`${t(`score.areas.${a.area}`)}: ${status}. ${t('score.weight', { weight: a.weight })}`}
      style={{
        gap: spacing.sm,
        paddingVertical: spacing.md,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.border,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <DimensionIcon dimension={AREA_DIMENSION[a.area]} size={36} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="label">{t(`score.areas.${a.area}`)}</AppText>
          <AppText variant="caption" color="textMuted">
            {t(`score.areaHints.${a.area}`)}
          </AppText>
        </View>
        {rated ? (
          <View style={{ alignItems: 'flex-end' }}>
            <AppText variant="metricSm" color="dataInk">
              {a.score}
            </AppText>
            <AppText variant="micro" color="textMuted">
              {t('score.weight', { weight: a.weight })}
            </AppText>
          </View>
        ) : null}
      </View>
      {rated ? (
        <Bar value={a.score!} />
      ) : (
        <View
          style={{
            paddingVertical: spacing.xs,
            paddingHorizontal: spacing.sm,
            borderRadius: radius.sm,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: colors.unknown,
            alignSelf: 'flex-start',
          }}
        >
          <AppText variant="caption" color="textMuted">
            {status}
          </AppText>
        </View>
      )}
    </View>
  );
}

export function AreaRows({ areas }: { areas: AreaScore[] }) {
  return (
    <View>
      {areas.map((a, i) => (
        <Row key={a.area} a={a} last={i === areas.length - 1} />
      ))}
    </View>
  );
}

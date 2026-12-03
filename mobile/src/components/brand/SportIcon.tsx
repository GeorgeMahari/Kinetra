/**
 * A sport's icon: one glyph per catalogue sport (Material Design Icons, Apache 2.0, drawn with
 * react-native-svg, so no icon font), on a soft brand-coloured disc. Where that set has no fitting
 * glyph (cross-country skiing, the jumps, triathlon), Kinetra draws its own on the same 24-unit grid.
 * Decorative to screen readers: the sport's name is always written next to it.
 */
import {
  mdiBadminton,
  mdiBasketball,
  mdiBike,
  mdiBoxingGlove,
  mdiCarabiner,
  mdiDanceBallroom,
  mdiDotsHorizontal,
  mdiDumbbell,
  mdiGymnastics,
  mdiHandball,
  mdiHiking,
  mdiHockeySticks,
  mdiKabaddi,
  mdiKarate,
  mdiKettlebell,
  mdiMeditation,
  mdiRacquetball,
  mdiRowing,
  mdiRugby,
  mdiRun,
  mdiRunFast,
  mdiSki,
  mdiSoccer,
  mdiSpear,
  mdiSwim,
  mdiTableTennis,
  mdiTennis,
  mdiVolleyball,
  mdiWeightLifter,
  mdiYoga,
} from '@mdi/js';
import { View } from 'react-native';
import type { ReactNode } from 'react';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { useTheme } from '@/design-system/ThemeProvider';

/** A line of the drawn glyphs: round ends, like the filled set's weight at 24 units. */
const line = (c: string, d: string, w = 2.4) => (
  <Path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
);

/** Kinetra's own glyphs, for sports the set does not draw. */
const DRAWN: Record<string, (c: string) => ReactNode> = {
  // A skier in diagonal stride, poles back, on one long ski: not the hiker of walking / hiking.
  cross_country_skiing: (c) => (
    <>
      <Circle cx={14.2} cy={3.4} r={2.1} fill={c} />
      {line(c, 'M13.4 7 L10.8 13')}
      {line(c, 'M13 8 L17 10.6')}
      {line(c, 'M12.4 8.4 L8.2 10.2')}
      {line(c, 'M10.8 13 L14.4 16 L15 20')}
      {line(c, 'M10.8 13 L8 16.6 L5.4 20')}
      {line(c, 'M17 10.6 L19.4 20', 1.3)}
      {line(c, 'M8.2 10.2 L2.8 18.4', 1.3)}
      {line(c, 'M1.8 21.4 H22.2', 1.6)}
    </>
  ),
  // A high jumper arched over the bar, between its two posts.
  athletics_jumps: (c) => (
    <>
      {line(c, 'M3.5 22 V11')}
      {line(c, 'M20.5 22 V11')}
      {line(c, 'M3.5 13.2 H20.5', 1.4)}
      <Circle cx={6.4} cy={9.2} r={2.1} fill={c} />
      {line(c, 'M8.6 9.6 C11 6.2 14.2 5.6 16.8 7.2')}
      {line(c, 'M16.8 7.2 L19.8 4.4')}
      {line(c, 'M16.4 7.6 L20.4 7.8')}
      {line(c, 'M9.4 8.4 L8.6 12.2')}
    </>
  ),
  // Its three legs: swim, bike, run.
  triathlon: (c) => (
    <>
      <G transform="translate(-0.5 0.5) scale(0.52)">
        <Path d={mdiSwim} fill={c} />
      </G>
      <G transform="translate(12 0.5) scale(0.52)">
        <Path d={mdiBike} fill={c} />
      </G>
      <G transform="translate(5.8 11.6) scale(0.52)">
        <Path d={mdiRun} fill={c} />
      </G>
    </>
  ),
};

const SPORT_ICON: Record<string, string> = {
  running: mdiRun,
  cycling: mdiBike,
  swimming: mdiSwim,
  walking_hiking: mdiHiking,
  rowing: mdiRowing,
  gym_strength: mdiDumbbell,
  weightlifting: mdiWeightLifter,
  calisthenics: mdiGymnastics,
  crossfit: mdiKettlebell,
  climbing: mdiCarabiner,
  football: mdiSoccer,
  basketball: mdiBasketball,
  volleyball: mdiVolleyball,
  handball: mdiHandball,
  ice_hockey: mdiHockeySticks,
  rugby: mdiRugby,
  tennis: mdiTennis,
  badminton: mdiBadminton,
  table_tennis: mdiTableTennis,
  padel: mdiRacquetball,
  martial_arts: mdiKarate,
  boxing: mdiBoxingGlove,
  wrestling: mdiKabaddi,
  yoga: mdiMeditation,
  pilates: mdiYoga,
  dance: mdiDanceBallroom,
  alpine_skiing: mdiSki,
  athletics_sprints: mdiRunFast,
  athletics_throws: mdiSpear,
  other: mdiDotsHorizontal,
};

export function SportIcon({ code, size = 40, selected = false }: { code: string; size?: number; selected?: boolean }) {
  const { colors } = useTheme();
  const ink = selected ? colors.onBrand : colors.brand;
  const drawn = DRAWN[code];
  const glyph = Math.round(size * 0.58);
  return (
    <View
      testID={`sport-icon-${code}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: selected ? colors.brand : colors.brandSoft,
      }}
    >
      <Svg width={glyph} height={glyph} viewBox="0 0 24 24">
        {drawn ? drawn(ink) : <Path d={SPORT_ICON[code] ?? mdiDotsHorizontal} fill={ink} />}
      </Svg>
    </View>
  );
}

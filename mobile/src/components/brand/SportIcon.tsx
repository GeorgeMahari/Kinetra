/**
 * A sport's icon: one glyph per catalogue sport (Material Design Icons, Apache 2.0, drawn with
 * react-native-svg, so no icon font), on a soft brand-coloured disc. Decorative to screen readers:
 * the sport's name is always written next to it.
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
  mdiHumanHandsup,
  mdiKabaddi,
  mdiKarate,
  mdiKettlebell,
  mdiMedal,
  mdiMeditation,
  mdiRacquetball,
  mdiRowing,
  mdiRugby,
  mdiRun,
  mdiRunFast,
  mdiSki,
  mdiSkiCrossCountry,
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
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/design-system/ThemeProvider';

const SPORT_ICON: Record<string, string> = {
  running: mdiRun,
  cycling: mdiBike,
  swimming: mdiSwim,
  walking_hiking: mdiHiking,
  rowing: mdiRowing,
  triathlon: mdiMedal,
  cross_country_skiing: mdiSkiCrossCountry,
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
  athletics_jumps: mdiHumanHandsup,
  athletics_throws: mdiSpear,
  other: mdiDotsHorizontal,
};

export function SportIcon({ code, size = 40, selected = false }: { code: string; size?: number; selected?: boolean }) {
  const { colors } = useTheme();
  const d = SPORT_ICON[code] ?? mdiDotsHorizontal;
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
        <Path d={d} fill={selected ? colors.onBrand : colors.brand} />
      </Svg>
    </View>
  );
}

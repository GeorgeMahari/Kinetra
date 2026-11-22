/**
 * A dimension's icon: a person doing the activity on a coloured disc. Seven come from the company's
 * icon set (PNG, 2026-11-23); "recovery and lifestyle", missing from that set, is drawn in the same
 * style (SVG, scripts/build-test-icons.py). Decorative to screen readers: the dimension's name is
 * always written next to it.
 */
import { Image, type ImageSourcePropType, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import type { DimensionKey } from '@/features/dimensions/dimensions';

import { DIMENSION_ICON_SVG } from './testIcons.generated';

const ICONS: Partial<Record<DimensionKey, ImageSourcePropType>> = {
  cardio: require('../../../assets/dimensions/cardio.png'),
  recovery: require('../../../assets/dimensions/recovery.png'),
  strength: require('../../../assets/dimensions/strength.png'),
  muscularEndurance: require('../../../assets/dimensions/muscularEndurance.png'),
  mobility: require('../../../assets/dimensions/mobility.png'),
  balance: require('../../../assets/dimensions/balance.png'),
  body: require('../../../assets/dimensions/body.png'),
};

export function hasDimensionIcon(dimension: string): boolean {
  return dimension in ICONS || dimension in DIMENSION_ICON_SVG;
}

export function DimensionIcon({ dimension, size = 32 }: { dimension: DimensionKey; size?: number }) {
  const source = ICONS[dimension];
  const xml = DIMENSION_ICON_SVG[dimension];
  if (!source && !xml) return null;
  return (
    <View
      testID={`dimension-icon-${dimension}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {source ? (
        <Image source={source} style={{ width: size, height: size }} resizeMode="contain" />
      ) : (
        <SvgXml xml={xml!} width={size} height={size} />
      )}
    </View>
  );
}

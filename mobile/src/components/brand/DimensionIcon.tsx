/**
 * A dimension's icon: a person doing the activity on a coloured disc (the company's icon set,
 * 2026-11-23). Lifestyle has no icon in that set yet, so it keeps its trail blaze. Decorative to
 * screen readers: the dimension's name is always written next to it.
 */
import { Image, type ImageSourcePropType, View } from 'react-native';

import { Blaze } from '@/components/brand/Blaze';
import { DIMENSIONS, type DimensionKey } from '@/features/dimensions/dimensions';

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
  return dimension in ICONS;
}

export function DimensionIcon({ dimension, size = 32 }: { dimension: DimensionKey; size?: number }) {
  const source = ICONS[dimension];
  if (!source) {
    const dim = DIMENSIONS.find((d) => d.key === dimension);
    return dim ? <Blaze {...dim.blaze} size={size} /> : null;
  }
  return (
    <View
      testID={`dimension-icon-${dimension}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Image source={source} style={{ width: size, height: size }} resizeMode="contain" />
    </View>
  );
}

/**
 * A test's icon: a person doing the test, on a badge in the colour of the test's dimension (the
 * company's icon style). Source SVGs: mobile/assets/tests, built by scripts/build-test-icons.py.
 * Decorative to screen readers: the test's name is always written next to it.
 */
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { TEST_ICON_SVG } from './testIcons.generated';

export function hasTestIcon(code: string): boolean {
  return code in TEST_ICON_SVG;
}

export function TestIcon({ code, size = 48 }: { code: string; size?: number }) {
  const xml = TEST_ICON_SVG[code];
  if (!xml) return null;
  return (
    <View testID={`test-icon-${code}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
}

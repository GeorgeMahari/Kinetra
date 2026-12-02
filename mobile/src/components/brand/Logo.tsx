import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { AppText } from '@/design-system/AppText';

import { BRAND_ICON_SVG } from './testIcons.generated';

/**
 * The Kinetra mark: a person striding up a hill towards a waymark flag, on a forest-green badge in
 * the same style as the test icons. Source: scripts/build-test-icons.py (assets/brand/logo.svg).
 * The badge reads on both the light ground and the forest shell, so `onShell` only changes the
 * wordmark's colour.
 */
export function LogoMark({ size = 64 }: { size?: number; onShell?: boolean }) {
  return (
    <View accessible accessibilityLabel="Kinetra" accessibilityRole="image">
      <SvgXml xml={BRAND_ICON_SVG.logo ?? null} width={size} height={size} />
    </View>
  );
}

export type BrandIconName = 'measured' | 'you' | 'safety' | 'recover' | 'email';

/** A brand badge (welcome promises, account screens), decorative: its text is always beside it. */
export function BrandIcon({ name, size = 48 }: { name: BrandIconName; size?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SvgXml xml={BRAND_ICON_SVG[name] ?? null} width={size} height={size} />
    </View>
  );
}

export function Logo({ size = 40, onShell = false }: { size?: number; onShell?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.3 }}>
      <LogoMark size={size} onShell={onShell} />
      <AppText variant="title" color={onShell ? 'onShell' : 'text'} style={{ fontSize: size * 0.62, lineHeight: size * 0.8, letterSpacing: 0.5 }}>
        kinetra
      </AppText>
    </View>
  );
}

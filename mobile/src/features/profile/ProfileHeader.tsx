/** Profile identity on the forest shell: initials on a white trail-blaze plate, name and email. */
import { View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import type { Me } from '@/api/auth';
import { AppText } from '@/design-system/AppText';
import { useTheme } from '@/design-system/ThemeProvider';

export function initialsOf(name: string | null, email: string): string {
  const source = (name ?? '').trim();
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase();
  }
  return (email[0] ?? '?').toUpperCase();
}

export function ProfileHeader({ user }: { user: Me }) {
  const { t } = useTranslation();
  const tr = t as unknown as (key: string, o?: Record<string, unknown>) => string;
  const { colors, spacing, radius, motion } = useTheme();
  const name = user.profile.display_name;
  return (
    <Animated.View
      entering={FadeInDown.duration(motion.duration.slow).reduceMotion(ReduceMotion.System)}
      testID="profile-header"
      style={{ backgroundColor: colors.shell, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.lg }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 64,
            height: 64,
            borderRadius: radius.plate * 2,
            backgroundColor: colors.plate,
            borderWidth: 1,
            borderColor: colors.plateBorder,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppText variant="title" style={{ color: colors.shell, letterSpacing: 0.5 }}>
            {initialsOf(name, user.email)}
          </AppText>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="title" color="onShell" numberOfLines={1} testID="profile-name">
            {name || tr('redesignProfile.header.noName')}
          </AppText>
          <AppText variant="caption" color="onShellMuted" numberOfLines={1}>
            {user.email}
          </AppText>
        </View>
      </View>
    </Animated.View>
  );
}

import * as Updates from 'expo-updates';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/design-system/ThemeProvider';
import { iconSize } from '@/design-system/tokens';

import { AppText } from '@/design-system/AppText';
import { Icon } from '@/design-system/Icon';

/**
 * expo-updates checks for an update each time the app starts and downloads it in the background
 * (app.json "updates"); it is applied the next time the app is opened. This only tells the person
 * that one is ready, on the home screen and never during a test, and offers to restart now.
 * Renders nothing when no update is waiting, in development, and when updates are disabled.
 */
export function UpdateNotice() {
  const { t } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  const { isUpdatePending } = Updates.useUpdates();
  const [restarting, setRestarting] = useState(false);
  if (!Updates.isEnabled || !isUpdatePending) return null;

  const restart = async () => {
    setRestarting(true);
    try {
      await Updates.reloadAsync();
    } catch {
      setRestarting(false); // the update still applies on the next start
    }
  };

  return (
    <View
      testID="update-notice"
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        backgroundColor: colors.dataInkSoft,
        borderRadius: radius.md,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
      }}
    >
      <Icon name="info" size={iconSize.sm + 2} color={colors.dataInk} />
      <AppText variant="caption" style={{ flex: 1 }}>
        {t('updates.ready')}
      </AppText>
      <Pressable
        testID="update-restart"
        accessibilityRole="button"
        onPress={restart}
        disabled={restarting}
        hitSlop={8}
      >
        <AppText variant="caption" color="brandText" style={{ fontWeight: '600' }}>
          {t('updates.restart')}
        </AppText>
      </Pressable>
    </View>
  );
}

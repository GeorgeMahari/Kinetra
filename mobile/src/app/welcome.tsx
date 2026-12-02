/**
 * Welcome: the trail head of the product. A forest panel tells the story in one glance (people on the
 * trail, each a test badge arriving in turn along the ridge), then the three promises as badges on a
 * dashed trail, then language, server status and the two ways in.
 */
import { router } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { useServerStatus } from '@/api/health';
import { useAuth } from '@/features/auth/AuthProvider';
import { AppText } from '@/design-system/AppText';
import { TrailRidge } from '@/features/auth/AuthHeader';
import { Button } from '@/components/forms/Button';
import { LanguagePicker } from '@/components/forms/LanguagePicker';
import { BrandIcon, Logo } from '@/components/brand/Logo';
import { Notice } from '@/components/feedback/Notice';
import { TestIcon } from '@/components/brand/TestIcon';
import { Screen } from '@/components/layout/Screen';
import { ServerStatusBanner } from '@/components/feedback/ServerStatusBanner';
import { useTheme } from '@/design-system/ThemeProvider';

// Four tests from four dimensions, in the same badges as the Tests page.
const STORY = ['cooper_12min', 'pushups', 'sit_reach', 'single_leg_stance'];

export default function Welcome() {
  const { t } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  const server = useServerStatus();
  const { sessionExpired } = useAuth();
  const canProceed = server.state === 'online';

  const pillars: { title: string; body: string; icon: 'measured' | 'you' | 'safety' }[] = [
    { title: t('welcome.pillarMeasured'), body: t('welcome.pillarMeasuredBody'), icon: 'measured' },
    { title: t('welcome.pillarYou'), body: t('welcome.pillarYouBody'), icon: 'you' },
    { title: t('welcome.pillarSafe'), body: t('welcome.pillarSafeBody'), icon: 'safety' },
  ];

  return (
    <Screen
      footer={
        <>
          <Button
            testID="get-started"
            label={t('welcome.getStarted')}
            disabled={!canProceed}
            onPress={() => router.push('/sign-up')}
          />
          <Button
            testID="have-account"
            variant="ghost"
            label={t('welcome.haveAccount')}
            disabled={!canProceed}
            onPress={() => router.push('/sign-in')}
          />
        </>
      }
    >
      <View style={{ gap: spacing.xl }}>
        {sessionExpired ? <Notice tone="info" message={t('auth.sessionExpired')} /> : null}

        <Animated.View
          entering={FadeInDown.duration(420).reduceMotion(ReduceMotion.System)}
          style={{ backgroundColor: colors.shell, borderRadius: radius.xl, overflow: 'hidden' }}
        >
          <View style={{ padding: spacing.lg, gap: spacing.md }}>
            <Logo size={30} onShell />
            <AppText variant="display" color="onShell" style={{ marginTop: spacing.sm }}>
              {t('welcome.title')}
            </AppText>
            <AppText color="onShellMuted">{t('welcome.body')}</AppText>
          </View>
          {/* The story: people arriving one by one on the trail. */}
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.lg, marginTop: spacing.sm }}
          >
            {STORY.map((name, i) => (
              <Animated.View
                key={name}
                // A calm rise, one after another (was a springy zoom that bounced for about a second).
                entering={FadeInDown.delay(180 + i * 60)
                  .duration(260)
                  .reduceMotion(ReduceMotion.System)}
                style={{ transform: [{ translateY: (STORY.length - 1 - i) * 6 }] }}
              >
                <TestIcon code={name} size={58} />
              </Animated.View>
            ))}
          </View>
          <TrailRidge height={52} opacity={0.12} />
          <AppText
            variant="caption"
            color="onShellMuted"
            style={{ position: 'absolute', right: spacing.lg, bottom: spacing.sm }}
          >
            {t('brand.tagline')}
          </AppText>
        </Animated.View>

        {/* Three promises as waypoints on one trail. */}
        <View>
          {pillars.map((p, i) => (
            <Animated.View
              key={p.title}
              entering={FadeInDown.delay(300 + i * 50)
                .duration(250)
                .reduceMotion(ReduceMotion.System)}
              style={{ flexDirection: 'row', gap: spacing.md }}
            >
              <View style={{ alignItems: 'center' }}>
                <BrandIcon name={p.icon} size={48} />
                {i < pillars.length - 1 ? (
                  <View
                    style={{
                      flex: 1,
                      width: 0,
                      minHeight: spacing.lg,
                      borderLeftWidth: 2,
                      borderStyle: 'dashed',
                      borderColor: colors.border,
                      marginVertical: 4,
                    }}
                  />
                ) : null}
              </View>
              <View style={{ flex: 1, gap: 2, paddingBottom: spacing.lg }}>
                <AppText variant="heading">{p.title}</AppText>
                <AppText variant="caption" color="textMuted">
                  {p.body}
                </AppText>
              </View>
            </Animated.View>
          ))}
        </View>

        <ServerStatusBanner state={server.state} onRetry={server.retry} />
        <LanguagePicker />

        <AppText variant="caption" color="textMuted">
          {t('welcome.disclaimer')}
        </AppText>
      </View>
    </Screen>
  );
}

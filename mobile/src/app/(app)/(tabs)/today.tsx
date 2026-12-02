/**
 * Today, built around the Physical Score (D48, D49).
 *
 * - Before the first-run tests are done: only those tests, with the way to continue. A brand-new
 *   person is taken to the start once per app session (profile, sport profile, then tests: D54).
 * - Afterwards: the score (opens its details), today's plan step, what the score is made of, the next
 *   steps and recent results. Personalising (goals, sports) is offered, never required.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { PhysicalScore } from '@/api/score';
import { Card } from '@/components/layout/Card';
import { ErrorState, Skeleton } from '@/components/feedback/States';
import { UpdateNotice } from '@/components/feedback/UpdateNotice';
import { Button } from '@/components/forms/Button';
import { SectionHeader } from '@/components/layout/ListRow';
import { Screen } from '@/components/layout/Screen';
import { AppText } from '@/design-system/AppText';
import { Icon } from '@/design-system/Icon';
import { FadeInItem, PressableScale } from '@/design-system/motion';
import { useTheme } from '@/design-system/ThemeProvider';
import { useAuth } from '@/features/auth/AuthProvider';
import { RecommendationCard } from '@/features/insights/RecommendationCard';
import { useDashboard } from '@/features/insights/useInsights';
import { useOnboardingStatus } from '@/features/onboarding/useOnboarding';
import { AreaRows } from '@/features/score/AreaRows';
import { BatteryList } from '@/features/score/BatteryList';
import { markFirstRun } from '@/features/score/session';
import { retestDue } from '@/features/score/format';
import { ScoreHero } from '@/features/score/ScoreHero';
import { useScore } from '@/features/score/useScore';
import { CompactBar } from '@/features/today/CompactBar';
import { RecentStrip } from '@/features/today/RecentStrip';
import { TodayPlanCard } from '@/features/today/TodayPlanCard';

// Open the first-run start automatically once per app session, for someone who has done nothing yet.
let startOpened = false;
export function resetStartAutoOpen() {
  startOpened = false;
}

function FirstRun({ score }: { score: PhysicalScore }) {
  const { t } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  markFirstRun(true);
  const done = score.battery.filter((b) => b.done).length;
  const started = done > 0 || score.intensity_ceiling !== null;
  return (
    <View style={{ gap: spacing.xl }}>
      <View
        testID="first-run"
        style={{ backgroundColor: colors.shell, borderRadius: radius.xl, padding: spacing.xl, gap: spacing.md }}
      >
        <AppText variant="title" color="onShell">
          {t('start.hubTitle')}
        </AppText>
        <AppText variant="body" color="onShellMuted">
          {t('start.hubBody')}
        </AppText>
        {score.intensity_ceiling ? (
          <AppText variant="label" color="onShell">
            {t('start.progress', { done, total: score.battery.length })}
          </AppText>
        ) : null}
        <Button
          testID="first-run-go"
          variant="secondary"
          label={t(started ? 'start.hubContinue' : 'start.hubStart')}
          onPress={() => router.push('/start')}
        />
      </View>
      {score.intensity_ceiling ? <BatteryList items={score.battery} /> : null}
    </View>
  );
}

function Personalise() {
  const { t } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  const status = useOnboardingStatus();
  if (!status.data || status.data.status === 'completed') return null;
  return (
    <PressableScale
      testID="today-personalise"
      accessibilityRole="button"
      onPress={() => router.push('/onboarding')}
      highlight={{ base: colors.surface, active: colors.brandSoft }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.lg,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="label">{t('onboarding.cardTitleStart')}</AppText>
        <AppText variant="caption" color="textMuted">
          {t('onboarding.cardBodyStart')}
        </AppText>
      </View>
      <Icon name="chevronRight" size={18} color={colors.brandText} />
    </PressableScale>
  );
}

export default function Today() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { user } = useAuth();
  const score = useScore();
  const dashboard = useDashboard();
  const [allRecs, setAllRecs] = useState(false);

  const untouched = !!score.data && !score.data.intensity_ceiling && score.data.battery.every((b) => !b.done);
  useEffect(() => {
    if (untouched && !startOpened) {
      startOpened = true;
      router.push('/start');
    }
  }, [untouched]);

  if (!user) return null;
  const p = user.profile;
  const greeting = p.display_name ? t('home.greeting', { name: p.display_name }) : t('home.greetingNoName');
  const s = score.data;
  const recs = dashboard.data?.recommendations ?? [];
  const shownRecs = allRecs ? recs : recs.slice(0, 2);

  return (
    <Screen
      onRefresh={() => Promise.all([score.refetch(), dashboard.refetch()])}
      topBar={<CompactBar title={greeting} count={s?.score != null ? String(s.score) : ''} />}
    >
      <View style={{ gap: spacing.xl }}>
        <UpdateNotice />
        <AppText testID="greeting" variant="display">
          {greeting}
        </AppText>

        {score.isPending ? (
          <Card>
            <Skeleton width="40%" height={24} />
            <Skeleton />
          </Card>
        ) : null}
        {score.isError ? <ErrorState error={score.error} onRetry={() => void score.refetch()} /> : null}

        {s && !s.complete ? <FirstRun score={s} /> : null}

        {s && s.complete ? (
          <>
            <PressableScale
              testID="open-score"
              motionless
              accessibilityRole="button"
              accessibilityHint={t('score.areasTitle')}
              onPress={() => router.push('/score')}
            >
              <ScoreHero data={s} />
            </PressableScale>

            {retestDue(s.retest_due_at) ? (
              <Card>
                <AppText variant="body">{t('score.retestDue')}</AppText>
                <Button
                  testID="today-retest"
                  variant="secondary"
                  label={t('score.retestNow')}
                  onPress={() => router.push('/start')}
                />
              </Card>
            ) : null}

            <FadeInItem index={1}>
              <TodayPlanCard />
            </FadeInItem>

            <FadeInItem index={2}>
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title={t('score.areasTitle')} caption={t('score.areasBody')} />
                <Card>
                  <AreaRows areas={s.areas} />
                </Card>
              </View>
            </FadeInItem>

            {dashboard.data && recs.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title={t('dashboard.nextTitle')} caption={t('dashboard.generalGuidance')} />
                {shownRecs.map((r) => (
                  <RecommendationCard key={r.code} rec={r} />
                ))}
                {recs.length > 2 ? (
                  <Button
                    variant="ghost"
                    testID="recs-toggle"
                    label={allRecs ? t('todayView.fewerRecs') : t('todayView.moreRecs', { count: recs.length - 2 })}
                    onPress={() => setAllRecs((v) => !v)}
                  />
                ) : null}
              </View>
            ) : null}

            {dashboard.data && dashboard.data.recent_results.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title={t('dashboard.recentTitle')} />
                <RecentStrip results={dashboard.data.recent_results} />
              </View>
            ) : null}

            <Personalise />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

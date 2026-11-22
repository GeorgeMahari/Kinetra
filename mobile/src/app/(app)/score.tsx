/**
 * The Physical Score, revealed after the first tests and opened from Today afterwards: the score on
 * the trail-head ridge, what it is made of, how to read it, and when to test again.
 */
import { router, Stack } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ErrorState, LoadingState } from '@/components/feedback/States';
import { Button } from '@/components/forms/Button';
import { Card } from '@/components/layout/Card';
import { SectionHeader } from '@/components/layout/ListRow';
import { Screen } from '@/components/layout/Screen';
import { AppText } from '@/design-system/AppText';
import { FadeInItem } from '@/design-system/motion';
import { useTheme } from '@/design-system/ThemeProvider';
import { AreaRows } from '@/features/score/AreaRows';
import { formatDate, retestDue } from '@/features/score/format';
import { ScoreHero } from '@/features/score/ScoreHero';
import { useScore } from '@/features/score/useScore';
import { goHome } from '@/navigation/afterSave';

export default function ScoreScreen() {
  const { t, i18n } = useTranslation();
  const { spacing } = useTheme();
  const score = useScore();
  if (score.isPending) return <LoadingState />;
  if (score.isError) return <ErrorState error={score.error} onRetry={() => void score.refetch()} />;
  const s = score.data;
  const lang = i18n.resolvedLanguage ?? 'en';
  const due = retestDue(s.retest_due_at);

  return (
    <Screen
      onRefresh={() => score.refetch()}
      footer={<Button testID="score-to-profile" label={t('score.toProfile')} onPress={goHome} />}
    >
      <Stack.Screen options={{ title: '' }} />
      <View style={{ gap: spacing.xl }}>
        <ScoreHero data={s} />

        <FadeInItem index={1}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t('score.areasTitle')} caption={t('score.areasBody')} />
            <Card>
              <AreaRows areas={s.areas} />
            </Card>
          </View>
        </FadeInItem>

        {s.score !== null ? (
          <FadeInItem index={2}>
            <View style={{ gap: spacing.sm }}>
              <AppText variant="heading">{t('score.meaningTitle')}</AppText>
              <AppText variant="body" color="textMuted">
                {t('score.meaning')}
              </AppText>
            </View>
          </FadeInItem>
        ) : null}

        {s.retest_due_at ? (
          <FadeInItem index={3}>
            <Card>
              <AppText variant="body">
                {due ? t('score.retestDue') : t('score.retest', { date: formatDate(s.retest_due_at, lang) })}
              </AppText>
              {due ? (
                <Button
                  testID="score-retest"
                  variant="secondary"
                  label={t('score.retestNow')}
                  onPress={() => router.push('/start')}
                />
              ) : null}
            </Card>
          </FadeInItem>
        ) : null}
      </View>
    </Screen>
  );
}

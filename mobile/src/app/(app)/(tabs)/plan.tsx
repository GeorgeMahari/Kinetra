/**
 * Plan: where you stand for health, and the daily steps that move you. Long term: the focus, its
 * target and the retest. Short term: today's tasks (a little more each week), this week. No points
 * and no streaks (D50).
 */
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { DimensionCode } from '@/api/onboarding';
import { Button } from '@/components/forms/Button';
import { Screen } from '@/components/layout/Screen';
import { ErrorState, LoadingState } from '@/components/feedback/States';
import { PlanHero } from '@/features/plan/PlanHero';
import { StartPlan } from '@/features/plan/StartPlan';
import { TargetCard } from '@/features/plan/TargetCard';
import { TaskList } from '@/features/plan/TaskList';
import { useAbandonPlan, usePlan, useSetTask, useStartPlan } from '@/features/plan/usePlan';
import { WeekStrip } from '@/features/plan/WeekStrip';
import { ZoneList } from '@/features/plan/ZoneList';
import { useTheme } from '@/design-system/ThemeProvider';

export default function PlanTab() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const plan = usePlan();
  const start = useStartPlan();
  const setTask = useSetTask();
  const abandon = useAbandonPlan();

  if (plan.isPending) return <LoadingState />;
  if (plan.isError) return <ErrorState error={plan.error} onRetry={() => void plan.refetch()} />;
  const view = plan.data;
  const p = view.plan;

  const toggle = (code: string, done: boolean) => {
    setTask.mutate(
      { code, done },
      { onError: () => Alert.alert(t('plan.tickFailed')) },
    );
  };

  const confirmAbandon = () =>
    Alert.alert(t('plan.abandonTitle'), t('plan.abandonBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('plan.abandon'), style: 'destructive', onPress: () => abandon.mutate() },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <Screen onRefresh={() => plan.refetch()}>
        {p ? (
          <View style={{ gap: spacing.xl }}>
            <PlanHero plan={p} />
            <TaskList tasks={p.today} onToggle={toggle} />
            <WeekStrip days={p.week} week={p.week_index} weeks={p.weeks} />
            {p.target ? <TargetCard target={p.target} endsOn={p.ends_on} /> : null}
            <ZoneList zones={view.zones} focus={p.primary} />
            <View style={{ gap: spacing.sm }}>
              <Button variant="ghost" label={t('plan.abandon')} onPress={confirmAbandon} testID="plan-abandon" />
            </View>
          </View>
        ) : (
          <View style={{ gap: spacing.xl }}>
            <StartPlan
              view={view}
              starting={start.isPending}
              onStart={(primary: DimensionCode) => start.mutate(primary)}
            />
            <ZoneList zones={view.zones} />
          </View>
        )}
      </Screen>
    </View>
  );
}

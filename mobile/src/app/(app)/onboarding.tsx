import { useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import type { FollowUpQuestion, OnboardingDraft, OnboardingSummary } from '@/api/onboarding';
import { errorMessage } from '@/api/errorMessage';
import { useAuth } from '@/features/auth/AuthProvider';
import { AppText } from '@/design-system/AppText';
import { Button } from '@/components/forms/Button';
import { Notice } from '@/components/feedback/Notice';
import { BadgeIcon } from '@/components/brand/TestIcon';
import { Screen } from '@/components/layout/Screen';
import { ErrorState, LoadingState } from '@/components/feedback/States';
import {
  activityFromDraft,
  buildAnswers,
  canContinue,
  COUNTED_STEPS,
  readinessQuestions,
  resumeStep,
  STEPS,
  stepName,
} from '@/features/onboarding/flow';
import {
  ActivityStep,
  FollowUpsStep,
  GoalsStep,
  IntroStep,
  ReadinessStep,
  SportsStep,
} from '@/features/onboarding/Steps';
import { PriorityList, ReadinessCard } from '@/features/onboarding/SummaryViews';
import { TrailRail } from '@/features/onboarding/TrailRail';
import { useStepBack } from '@/navigation/useStepBack';
import {
  useInvalidateOnboarding,
  useOnboardingApi,
  useOnboardingStatus,
  useSports,
} from '@/features/onboarding/useOnboarding';
import { goHome } from '@/navigation/afterSave';
import { useTheme } from '@/design-system/ThemeProvider';

export default function Onboarding() {
  const { t } = useTranslation();
  const { colors, spacing, radius, motion } = useTheme();
  const { api } = useOnboardingApi();
  const { user } = useAuth();
  const questions = readinessQuestions(user?.profile.sex_for_norms);
  const status = useOnboardingStatus();
  const sports = useSports();
  const invalidate = useInvalidateOnboarding();
  const queryClient = useQueryClient();
  // Opened from the first-run start (D54): the tests come right after, so the start's intro is enough.
  const firstRun = useLocalSearchParams<{ then?: string }>().then === 'tests';

  const [draft, setDraft] = useState<OnboardingDraft>({});
  const [step, setStep] = useState(0);
  const [followUps, setFollowUps] = useState<FollowUpQuestion[] | undefined>();
  const [summary, setSummary] = useState<OnboardingSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resumed, setResumed] = useState(false);

  // Resume saved progress once (a completed onboarding starts again from the saved answers' defaults).
  // Adjusting state during render, not in an effect, avoids an extra render pass with the empty draft.
  if (!resumed && status.data) {
    setResumed(true);
    if (status.data.status === 'in_progress') {
      setDraft(status.data.draft);
      setStep(Math.max(firstRun ? 1 : 0, resumeStep(status.data.step, status.data.draft)));
    } else if (firstRun) {
      setStep(1);
    }
  }

  const name = stepName(step);
  // Back goes to the previous question, not out of the questionnaire (the summary closes it). On the
  // first run, Back from the first question returns to the start's About step, with its answers.
  const leaveRef = useRef<(fn: () => void) => void>((fn) => fn());
  const back = () => {
    if (firstRun && step <= 1) leaveRef.current(() => router.replace({ pathname: '/start', params: { step: 'about' } }));
    else setStep((s) => Math.max(0, s - 1));
  };
  const { leave } = useStepBack(step > 0 && name !== 'summary', back);
  useEffect(() => {
    leaveRef.current = leave;
  }, [leave]);

  // Entering the follow-ups step drops questions fetched for earlier answers.
  const [prevName, setPrevName] = useState(name);
  if (prevName !== name) {
    setPrevName(name);
    if (name === 'followUps') setFollowUps(undefined);
  }

  // Follow-up questions depend on the activity answers; fetch them when entering that step.
  useEffect(() => {
    if (name !== 'followUps') return;
    const activity = activityFromDraft(draft);
    if (!activity) return;
    let active = true;
    api
      .followUps(activity)
      .then((q) => active && setFollowUps(q))
      .catch((err: unknown) => active && setError(errorMessage(t, err)));
    return () => {
      active = false;
    };
    // Only re-fetch when entering the step, not on every follow-up answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  if (status.isPending) return <LoadingState />;
  if (status.isError) return <ErrorState error={status.error} onRetry={() => void status.refetch()} />;

  const update = (patch: Partial<OnboardingDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const save = (nextStep: number) => api.saveDraft(nextStep, draft);

  const next = async () => {
    setError(null);
    setBusy(true);
    try {
      if (name === 'readiness') {
        const answers = buildAnswers(draft, questions);
        if (!answers) {
          setError(t('onboarding.readinessIncomplete'));
          return;
        }
        setSummary(await api.complete(answers));
        await invalidate();
        // The safety check sets which tests the score's battery holds.
        await queryClient.invalidateQueries({ queryKey: ['assessments'] });
        setStep(STEPS.indexOf('summary'));
      } else {
        await save(step + 1);
        setStep(step + 1);
      }
    } catch (err) {
      setError(errorMessage(t, err));
    } finally {
      setBusy(false);
    }
  };

  const saveAndExit = async () => {
    setError(null);
    setBusy(true);
    try {
      await save(step);
      await invalidate();
      leave(() => router.back());
    } catch (err) {
      setError(errorMessage(t, err));
    } finally {
      setBusy(false);
    }
  };

  const counted = step >= 1 && step <= COUNTED_STEPS;

  const body = (() => {
    switch (name) {
      case 'intro':
        return <IntroStep />;
      case 'goals':
        return <GoalsStep draft={draft} update={update} />;
      case 'activity':
        return <ActivityStep draft={draft} update={update} />;
      case 'sports':
        return <SportsStep draft={draft} update={update} sports={sports.data} />;
      case 'followUps':
        return <FollowUpsStep draft={draft} update={update} questions={followUps} />;
      case 'readiness':
        return <ReadinessStep draft={draft} update={update} questions={questions} />;
      case 'summary':
        return summary ? (
          <View style={{ gap: spacing.xl }}>
            <View style={{ backgroundColor: colors.shell, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm }}>
              <BadgeIcon name="single_leg_stance" size={52} />
              <AppText variant="title" color="onShell">
                {t('onboarding.summaryTitle')}
              </AppText>
              <AppText color="onShellMuted">{t('onboarding.summaryBody')}</AppText>
            </View>
            {summary.readiness ? <ReadinessCard readiness={summary.readiness} /> : null}
            <AppText variant="heading">{t('onboarding.priorityTitle')}</AppText>
            <PriorityList priorities={summary.priorities} />
          </View>
        ) : null;
    }
  })();

  const footer =
    name === 'summary' ? (
      firstRun ? (
        <Button testID="onboarding-to-tests" label={t('onboarding.toTests')} onPress={() => router.replace('/start')} />
      ) : (
        <Button testID="onboarding-done" label={t('onboarding.done')} onPress={goHome} />
      )
    ) : (
      <>
        <Button
          testID="onboarding-next"
          label={name === 'intro' ? t('onboarding.start') : name === 'readiness' ? t('onboarding.finish') : t('onboarding.next')}
          loading={busy}
          disabled={!canContinue(name, draft, questions)}
          onPress={() => void next()}
        />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {step > 0 ? (
            <View style={{ flex: 1 }}>
              <Button variant="ghost" label={t('onboarding.back')} onPress={back} disabled={busy} />
            </View>
          ) : null}
          {step > 0 ? (
            <View style={{ flex: 2 }}>
              <Button
                testID="onboarding-save-exit"
                variant="ghost"
                label={t('onboarding.saveExit')}
                onPress={() => void saveAndExit()}
                disabled={busy}
              />
            </View>
          ) : null}
        </View>
      </>
    );

  return (
    <>
      <Stack.Screen options={{ title: counted ? t('onboarding.stepOf', { current: step, total: COUNTED_STEPS }) : '' }} />
      <Screen header footer={footer}>
        <View style={{ gap: spacing.xl }}>
          {counted ? <TrailRail current={step} total={COUNTED_STEPS} /> : null}
          {error ? <Notice tone="error" message={error} testID="onboarding-error" /> : null}
          {/* Each step arrives with a short rise (static under Reduce Motion). */}
          <Animated.View key={name} entering={FadeInDown.duration(motion.duration.slow).reduceMotion(ReduceMotion.System)}>
            {body}
          </Animated.View>
        </View>
      </Screen>
    </>
  );
}

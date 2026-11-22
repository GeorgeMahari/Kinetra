/**
 * First run, tests first (D49): intro → about you (sex for norms, height) → safety check → the test
 * checklist. The safety check is recorded on its own (POST /onboarding/screening) and sets which
 * tests are allowed; goals and sports come later, as optional personalisation.
 */
import { useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { errorMessage } from '@/api/errorMessage';
import type { SexForNorms } from '@/api/auth';
import { ACTIVITY_LEVELS, type ActivityLevel, READINESS_QUESTIONS, type ReadinessQuestion } from '@/api/onboarding';
import { Pictogram } from '@/components/brand/Pictogram';
import { ErrorState, LoadingState } from '@/components/feedback/States';
import { Notice } from '@/components/feedback/Notice';
import { Button } from '@/components/forms/Button';
import { OptionCard, Stepper, YesNo } from '@/components/forms/Choice';
import { SegmentedControl } from '@/components/forms/SegmentedControl';
import { TextField } from '@/components/forms/TextField';
import { Card } from '@/components/layout/Card';
import { Screen } from '@/components/layout/Screen';
import { AppText } from '@/design-system/AppText';
import { useTheme } from '@/design-system/ThemeProvider';
import { useAuth } from '@/features/auth/AuthProvider';
import { BatteryList, nextBatteryTest, roundItems } from '@/features/score/BatteryList';
import { markFirstRun } from '@/features/score/session';
import { useScore, useScoreApi } from '@/features/score/useScore';
import { useStepBack } from '@/navigation/useStepBack';
import { parseHeight } from '@/features/auth/validation';

type Step = 'intro' | 'about' | 'safety' | 'tests';

function Heading({ title, body }: { title: string; body: string }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="title">{title}</AppText>
      <AppText variant="body" color="textMuted">
        {body}
      </AppText>
    </View>
  );
}

function Intro({ onBegin }: { onBegin: () => void }) {
  const { t } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  return (
    <View style={{ gap: spacing.xl }}>
      <View style={{ backgroundColor: colors.shell, borderRadius: radius.xl, padding: spacing.xl, gap: spacing.lg }}>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {(['body_measurements', 'pushups', 'single_leg_stance', 'sit_reach'] as const).map((p) => (
            <Pictogram key={p} name={p} size={44} variant="bare" color={colors.onShell} />
          ))}
        </View>
        <AppText variant="display" color="onShell">
          {t('start.introTitle')}
        </AppText>
        <AppText variant="body" color="onShellMuted">
          {t('start.introBody')}
        </AppText>
      </View>
      <Card>
        <AppText variant="heading">{t('start.introNeedTitle')}</AppText>
        <AppText variant="body" color="textMuted">
          {t('start.introNeed')}
        </AppText>
      </Card>
      <AppText variant="caption" color="textMuted">
        {t('start.introSafety')}
      </AppText>
      <View style={{ gap: spacing.sm }}>
        <Button testID="start-begin" label={t('start.begin')} onPress={onBegin} />
        <Button variant="ghost" label={t('start.later')} onPress={() => router.back()} />
      </View>
    </View>
  );
}

function About({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { user, updateProfile } = useAuth();
  const [sex, setSex] = useState<SexForNorms>(user?.profile.sex_for_norms ?? 'not_specified');
  const [height, setHeight] = useState(user?.profile.height_cm ? String(user.profile.height_cm) : '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    const parsed = parseHeight(height);
    if (parsed.error || parsed.value === null) {
      setHeight('');
      setError(t('validation.heightImpossible'));
      return;
    }
    const h = parsed.value;
    setSaving(true);
    setError(null);
    try {
      await updateProfile({ sex_for_norms: sex, height_cm: h });
      onDone();
    } catch (err) {
      setError(errorMessage(t, err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <View style={{ gap: spacing.xl }}>
      <Heading title={t('start.aboutTitle')} body={t('start.aboutBody')} />
      <View style={{ gap: spacing.sm }}>
        <AppText variant="label">{t('start.sexLabel')}</AppText>
        <SegmentedControl<SexForNorms>
          accessibilityLabel={t('start.sexLabel')}
          value={sex}
          onChange={setSex}
          segments={[
            { value: 'female', label: t('start.sexFemale') },
            { value: 'male', label: t('start.sexMale') },
            { value: 'not_specified', label: t('start.sexNone') },
          ]}
        />
        {sex === 'not_specified' ? (
          <AppText variant="caption" color="textMuted">
            {t('start.sexNoneHint')}
          </AppText>
        ) : null}
      </View>
      <TextField
        testID="start-height"
        label={t('start.heightLabel')}
        hint={t('start.heightHint')}
        keyboardType="numeric"
        value={height}
        onChangeText={(v) => {
          setHeight(v);
          if (v) setError(null);
        }}
        onBlur={() => {
          // An impossible height is cleared at once, with the possible range.
          if (parseHeight(height).error) {
            setHeight('');
            setError(t('validation.heightImpossible'));
          }
        }}
        error={error ?? undefined}
      />
      <Button
        testID="start-about-next"
        label={t('start.continue')}
        loading={saving}
        disabled={!height.trim()}
        onPress={() => void save()}
      />
    </View>
  );
}

function Safety({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { user } = useAuth();
  const { api } = useScoreApi();
  const queryClient = useQueryClient();
  const questions = READINESS_QUESTIONS.filter((q) => q !== 'pregnancy' || user?.profile.sex_for_norms !== 'male');
  const [answers, setAnswers] = useState<Partial<Record<ReadinessQuestion, boolean>>>({});
  const [level, setLevel] = useState<ActivityLevel | null>(null);
  const [sessions, setSessions] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const complete = level !== null && sessions !== null && questions.every((q) => answers[q] !== undefined);

  const save = async () => {
    if (!complete) {
      setError(t('start.answerAll'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.screen({ readiness: answers, activity_level: level, exercise_sessions_per_week: sessions });
      await queryClient.invalidateQueries({ queryKey: ['assessments'] });
      await queryClient.invalidateQueries({ queryKey: ['onboarding'] });
      onDone();
    } catch (err) {
      setError(errorMessage(t, err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ gap: spacing.xl }}>
      <Heading title={t('start.safetyTitle')} body={t('start.safetyBody')} />
      <View style={{ gap: spacing.sm }}>
        {questions.map((q) => (
          <Card key={q}>
            <YesNo
              testID={`ready-${q}`}
              question={t(`readiness.${q}`)}
              value={answers[q]}
              onChange={(v) => setAnswers((a) => ({ ...a, [q]: v }))}
              yesLabel={t('onboarding.yes')}
              noLabel={t('onboarding.no')}
            />
          </Card>
        ))}
      </View>
      <View style={{ gap: spacing.sm }}>
        <AppText variant="label">{t('start.activityLabel')}</AppText>
        {ACTIVITY_LEVELS.map((l) => (
          <OptionCard
            key={l}
            testID={`level-${l}`}
            title={t(`activityLevels.${l}`)}
            body={t(`activityLevels.${l}Body`)}
            selected={level === l}
            onPress={() => setLevel(l)}
          />
        ))}
      </View>
      <Stepper
        testID="sessions"
        label={t('start.sessionsLabel')}
        hint={t('start.sessionsHint')}
        value={sessions}
        onChange={setSessions}
        max={21}
      />
      {error ? <Notice tone="error" message={error} /> : null}
      {complete ? null : (
        <AppText testID="start-safety-missing" variant="caption" color="textMuted">
          {t('start.answerAll')}
        </AppText>
      )}
      <Button
        testID="start-safety-next"
        label={t('start.continue')}
        loading={saving}
        disabled={!complete}
        onPress={() => void save()}
      />
      <AppText variant="caption" color="textMuted">
        {t('onboarding.readinessDisclaimer')}
      </AppText>
    </View>
  );
}

function Tests() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const score = useScore();
  if (score.isPending) return <LoadingState />;
  if (score.isError) return <ErrorState error={score.error} onRetry={() => void score.refetch()} />;
  const items = roundItems(score.data);
  if (items.some((b) => !b.done)) markFirstRun(true);
  const done = items.filter((b) => b.done).length;
  const next = nextBatteryTest(items);
  const limited = score.data.intensity_ceiling === 'non_exertional';
  return (
    <View style={{ gap: spacing.xl }}>
      <Heading title={t('start.testsTitle')} body={t('start.testsBody')} />
      {limited ? <Notice tone="info" message={t('start.testsLimited')} /> : null}
      <AppText variant="label" color="textMuted">
        {t('start.progress', { done, total: items.length })}
      </AppText>
      <BatteryList items={items} />
      {next ? (
        <Button
          testID="start-next-test"
          label={t('start.startTest', { name: t(`assess.tests.${next.test_code}.name`) })}
          onPress={() => router.push({ pathname: '/test/[code]', params: { code: next.test_code } })}
        />
      ) : (
        <Button testID="start-see-score" label={t('start.seeScore')} onPress={() => router.replace('/score')} />
      )}
    </View>
  );
}

export default function Start() {
  const { user } = useAuth();
  const score = useScore();
  // The steps walked so far, so Back returns one step at a time.
  const [history, setHistory] = useState<Step[]>([]);
  const go = (next: Step) => setHistory((h) => [...h, next]);
  useStepBack(history.length > 1, () => setHistory((h) => h.slice(0, -1)));
  if (!user) return null;
  // Someone who already did the safety check goes straight to the tests.
  const initial: Step = score.data?.intensity_ceiling ? 'tests' : 'intro';
  if (history.length === 0 && !score.isPending) {
    setHistory([initial]);
    return null;
  }
  const current = history[history.length - 1] ?? null;
  const profileReady = user.profile.sex_for_norms !== 'not_specified' && user.profile.height_cm !== null;

  return (
    <Screen>
      <Stack.Screen options={{ title: '' }} />
      {current === null ? <LoadingState /> : null}
      {current === 'intro' ? <Intro onBegin={() => go(profileReady ? 'safety' : 'about')} /> : null}
      {current === 'about' ? <About onDone={() => go('safety')} /> : null}
      {current === 'safety' ? <Safety onDone={() => go('tests')} /> : null}
      {current === 'tests' ? <Tests /> : null}
    </Screen>
  );
}

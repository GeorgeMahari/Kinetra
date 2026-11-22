/** Tests first (D49): intro → about you → safety check → the test checklist. */
import '@/i18n';

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import { READINESS_QUESTIONS } from '@/api/onboarding';
import i18n from '@/i18n';
import { createFakeBackend, providers, TEST_USER } from '@/test-utils/fakeBackend';

import ScoreScreen from '../(app)/score';
import Start from '../(app)/start';

const TestStub = () => null;
const routes = { start: Start, score: ScoreScreen, 'test/[code]': TestStub, home: TestStub };

beforeEach(() => i18n.changeLanguage('en'));

async function answerSafety(yesTo: string[] = []) {
  for (const q of READINESS_QUESTIONS) {
    // TEST_USER has no sex for norms set, so the pregnancy question is asked too.
    await fireEvent.press(await screen.findByTestId(`ready-${q}-${yesTo.includes(q) ? 'yes' : 'no'}`));
  }
  await fireEvent.press(screen.getByTestId('level-moderate'));
  await fireEvent.press(screen.getByTestId('sessions-inc'));
  await fireEvent.press(screen.getByTestId('sessions-inc'));
}

it('walks a new user from the intro to the test checklist, sending exactly the answers given', async () => {
  const backend = createFakeBackend();
  backend.setNewcomer();
  const updateProfile = jest.fn().mockResolvedValue(TEST_USER);
  await renderRouter(routes, { initialUrl: '/start', wrapper: providers(backend.request, TEST_USER, { updateProfile }) });

  await fireEvent.press(await screen.findByTestId('start-begin'));
  // About you: sex for norms and height, saved to the profile.
  await fireEvent.press(await screen.findByText('Men'));
  await fireEvent.changeText(screen.getByTestId('start-height'), '178');
  await fireEvent.press(screen.getByTestId('start-about-next'));
  await waitFor(() => expect(updateProfile).toHaveBeenCalledWith({ sex_for_norms: 'male', height_cm: 178 }));

  // Safety check: nothing is sent until every question is answered.
  await fireEvent.press(await screen.findByTestId('start-safety-next'));
  expect(await screen.findByText('Answer every question to continue.')).toBeTruthy();
  await answerSafety();
  await fireEvent.press(screen.getByTestId('start-safety-next'));

  await waitFor(() => expect(backend.calls.some((c) => c.path === '/onboarding/screening')).toBe(true));
  const sent = backend.calls.find((c) => c.path === '/onboarding/screening')!.body as Record<string, unknown>;
  expect(sent).toEqual({
    readiness: Object.fromEntries(READINESS_QUESTIONS.map((q) => [q, false])),
    activity_level: 'moderate',
    exercise_sessions_per_week: 2,
  });

  // The checklist: seven tests for someone cleared for effort, none done yet.
  expect(await screen.findByText('Your tests')).toBeTruthy();
  expect(screen.getByText('0 of 7 done')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('start-next-test'));
  await waitFor(() => expect(screen).toHavePathname('/test/body_measurements'));
});

it('leaves effort tests out after a "consult" answer, and says why', async () => {
  const backend = createFakeBackend();
  backend.setNewcomer();
  await renderRouter(routes, { initialUrl: '/start', wrapper: providers(backend.request, { ...TEST_USER, profile: { ...TEST_USER.profile, sex_for_norms: 'female', height_cm: 165 } }) });
  await fireEvent.press(await screen.findByTestId('start-begin'));
  await answerSafety(['chest_pain']);
  await fireEvent.press(screen.getByTestId('start-safety-next'));
  expect(await screen.findByText(/tests that need effort are left out/)).toBeTruthy();
  expect(screen.getByText('0 of 4 done')).toBeTruthy();
  expect(screen.queryByTestId('battery-pushups')).toBeNull();
});

it('shows the score, what it is made of and how to read it', async () => {
  const backend = createFakeBackend();
  await renderRouter(routes, { initialUrl: '/score', wrapper: providers(backend.request) });
  expect(await screen.findByTestId('score-value')).toHaveTextContent('61');
  expect(screen.getByTestId('area-cardio')).toHaveTextContent(/Heart and lungs/);
  expect(screen.getByText(/50 is the middle/)).toBeTruthy();
});

it('Back goes one step back through the start, not out of it', async () => {
  const backend = createFakeBackend();
  backend.setNewcomer();
  const updateProfile = jest.fn().mockResolvedValue(TEST_USER);
  // Like the app: the start opens above another screen.
  await renderRouter(routes, { initialUrl: '/home', wrapper: providers(backend.request, TEST_USER, { updateProfile }) });
  await act(() => router.push('/start'));
  await fireEvent.press(await screen.findByTestId('start-begin'));
  await fireEvent.changeText(await screen.findByTestId('start-height'), '178');
  await fireEvent.press(screen.getByTestId('start-about-next'));
  expect(await screen.findByText('Safety check')).toBeTruthy();

  await act(() => router.back());
  expect(await screen.findByText('About you')).toBeTruthy();
  expect(screen).toHavePathname('/start');
  await act(() => router.back());
  expect(await screen.findByText('Let’s see where you stand')).toBeTruthy();
  expect(screen).toHavePathname('/start');
  // From the first step, Back leaves the start.
  await act(() => router.back());
  await waitFor(() => expect(screen).toHavePathname('/home'));
});

it('leaving the start mid-way to another screen works, without a navigation loop', async () => {
  const backend = createFakeBackend();
  backend.setNewcomer();
  await renderRouter(routes, {
    initialUrl: '/home',
    wrapper: providers(backend.request, { ...TEST_USER, profile: { ...TEST_USER.profile, sex_for_norms: 'female', height_cm: 165 } }),
  });
  await act(() => router.push('/start'));
  await fireEvent.press(await screen.findByTestId('start-begin'));
  expect(await screen.findByText('Safety check')).toBeTruthy();
  // Like "See your Physical Score" or going home: not a Back, so it must go through.
  await act(() => router.dismissTo('/home' as never));
  await waitFor(() => expect(screen).toHavePathname('/home'));
});

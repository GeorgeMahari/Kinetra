/**
 * First run (D54): intro → about you (name, sex, height) → the sport profile (questionnaire with its
 * safety check) → the test checklist.
 */
import '@/i18n';

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import { READINESS_QUESTIONS } from '@/api/onboarding';
import i18n from '@/i18n';
import { createFakeBackend, providers, TEST_USER } from '@/test-utils/fakeBackend';

import Onboarding from '../(app)/onboarding';
import ScoreScreen from '../(app)/score';
import Start from '../(app)/start';

const TestStub = () => null;
const routes = { start: Start, onboarding: Onboarding, score: ScoreScreen, 'test/[code]': TestStub, home: TestStub };
const READY_PROFILE = { ...TEST_USER, profile: { ...TEST_USER.profile, sex_for_norms: 'female' as const, height_cm: 165 } };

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

const next = () => fireEvent.press(screen.getByTestId('onboarding-next'));

it('asks who you are, then your sport profile, and only then shows the tests', async () => {
  const backend = createFakeBackend();
  backend.setNewcomer();
  const updateProfile = jest.fn().mockResolvedValue(TEST_USER);
  await renderRouter(routes, { initialUrl: '/start', wrapper: providers(backend.request, TEST_USER, { updateProfile }) });

  await fireEvent.press(await screen.findByTestId('start-begin'));
  // About you: a name is required.
  expect(await screen.findByText('About you')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('start-name'), '  ');
  await fireEvent.changeText(screen.getByTestId('start-height'), '178');
  expect(screen.getByTestId('start-about-next')).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId('start-name'), ' George ');
  await fireEvent.press(await screen.findByText('Male'));
  await fireEvent.press(screen.getByTestId('start-about-next'));
  await waitFor(() => expect(updateProfile).toHaveBeenCalledWith({ display_name: 'George', sex_for_norms: 'male', height_cm: 178 }));

  // The sport profile, straight at its first question (the start's intro already explained).
  expect(await screen.findByText('What would you like to focus on?')).toBeTruthy();
  expect(screen).toHavePathname('/onboarding');
  await fireEvent.press(screen.getByTestId('goal-get_stronger'));
  await next();
  expect(await screen.findByText('Your activity today')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('level-moderate'));
  await fireEvent.press(screen.getByTestId('sessions-inc'));
  await fireEvent.press(screen.getByTestId('experience-one_to_three_years'));
  await next();
  expect(await screen.findByText('Sports and activities')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('sport-cycling'));
  await next();
  expect(await screen.findByText(/Your sports say little about strength/)).toBeTruthy();
  await next();
  expect(await screen.findByText('Safety check')).toBeTruthy();
  for (const q of READINESS_QUESTIONS) await fireEvent.press(screen.getByTestId(`ready-${q}-no`));
  await next();

  // Then the tests.
  await fireEvent.press(await screen.findByTestId('onboarding-to-tests'));
  expect(await screen.findByText('Your physical profile')).toBeTruthy();
  expect(screen).toHavePathname('/start');
  expect(screen.getByText('0 of 7 done')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('start-next-test'));
  await waitFor(() => expect(screen).toHavePathname('/test/body_measurements'));
});

it('with the sport profile already done, asks only the short safety check and leaves effort tests out after a "consult"', async () => {
  const backend = createFakeBackend();
  backend.setNewcomer({ status: 'completed' });
  await renderRouter(routes, { initialUrl: '/start', wrapper: providers(backend.request, READY_PROFILE) });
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
  expect(screen.getByText(/weighted average/)).toBeTruthy();
});

it('Back goes one step back through the start, not out of it', async () => {
  const backend = createFakeBackend();
  backend.setNewcomer();
  // Like the app: the start opens above another screen.
  await renderRouter(routes, { initialUrl: '/home', wrapper: providers(backend.request) });
  await act(() => router.push('/start'));
  await fireEvent.press(await screen.findByTestId('start-begin'));
  expect(await screen.findByText('About you')).toBeTruthy();

  await act(() => router.back());
  expect(await screen.findByText('Let’s see where you stand')).toBeTruthy();
  expect(screen).toHavePathname('/start');
  // From the first step, Back leaves the start.
  await act(() => router.back());
  await waitFor(() => expect(screen).toHavePathname('/home'));
});

it('leaving the start mid-way to another screen works, without a navigation loop', async () => {
  const backend = createFakeBackend();
  backend.setNewcomer({ status: 'completed' });
  await renderRouter(routes, { initialUrl: '/home', wrapper: providers(backend.request, READY_PROFILE) });
  await act(() => router.push('/start'));
  await fireEvent.press(await screen.findByTestId('start-begin'));
  expect(await screen.findByText('Safety check')).toBeTruthy();
  // Like "See your Physical Score" or going home: not a Back, so it must go through.
  await act(() => router.dismissTo('/home' as never));
  await waitFor(() => expect(screen).toHavePathname('/home'));
});

it('keeps what was typed when going back, and Back from the first question returns to About', async () => {
  const backend = createFakeBackend();
  backend.setNewcomer();
  const updateProfile = jest.fn().mockResolvedValue(TEST_USER);
  await renderRouter(routes, { initialUrl: '/home', wrapper: providers(backend.request, TEST_USER, { updateProfile }) });
  await act(() => router.push('/start'));

  await fireEvent.press(await screen.findByTestId('start-begin'));
  await fireEvent.changeText(await screen.findByTestId('start-name'), 'Ana');
  await fireEvent.changeText(screen.getByTestId('start-height'), '165');
  // Back to the intro and on again: the answers are still there.
  await act(() => router.back());
  await fireEvent.press(await screen.findByTestId('start-begin'));
  expect(await screen.findByTestId('start-name')).toHaveProp('value', 'Ana');
  expect(screen.getByTestId('start-height')).toHaveProp('value', '165');

  await fireEvent.press(await screen.findByText('Female'));
  await fireEvent.press(screen.getByTestId('start-about-next'));
  expect(await screen.findByText('What would you like to focus on?')).toBeTruthy();
  // Back from the first question: About again, not the questionnaire's intro.
  await fireEvent.press(screen.getByText('Back'));
  expect(await screen.findByText('About you')).toBeTruthy();
  expect(screen).toHavePathname('/start');
});

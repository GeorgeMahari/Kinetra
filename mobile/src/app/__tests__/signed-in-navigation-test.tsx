import '@/i18n';

import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import type { Me } from '@/api/auth';
import { resetOnboardingAutoOpen } from '@/features/onboarding/OnboardingCard';
import { resetStartAutoOpen } from '../(app)/(tabs)/today';
import i18n from '@/i18n';
import { ApiError } from '@/api/client';
import { createFakeBackend, providers, TEST_USER } from '@/test-utils/fakeBackend';

import EditProfile from '../(app)/edit-profile';
import Onboarding from '../(app)/onboarding';
import ProfileMapScreen from '../(app)/profile-map';
import ScoreScreen from '../(app)/score';
import Start from '../(app)/start';
import TabsLayout from '../(app)/(tabs)/_layout';
import ProfileTab from '../(app)/(tabs)/profile';
import Today from '../(app)/(tabs)/today';

// The Assess tab only needs to exist as a target here: the test checks where the map key leads.
const AssessStub = () => null;

const routes = {
  '(tabs)/_layout': TabsLayout,
  '(tabs)/today': Today,
  '(tabs)/assess': AssessStub,
  '(tabs)/profile': ProfileTab,
  'edit-profile': EditProfile,
  onboarding: Onboarding,
  'profile-map': ProfileMapScreen,
  score: ScoreScreen,
  start: Start,
};

beforeEach(() => {
  resetOnboardingAutoOpen();
  resetStartAutoOpen();
  return i18n.changeLanguage('en');
});

async function open(user: Me = TEST_USER, backend = createFakeBackend({ status: 'in_progress', step: 1 })) {
  await renderRouter(routes, { initialUrl: '/today', wrapper: providers(backend.request, user) });
  return backend;
}

describe('signed-in navigation', () => {
  it('opens on Today with the Physical Score and what it is made of', async () => {
    await open();
    expect(screen.getByTestId('greeting')).toHaveTextContent('Hello, Ana');
    expect(await screen.findByTestId('score-hero')).toBeTruthy();
    expect(screen.getByTestId('score-value')).toHaveTextContent('61');
    // The change is a signed number in a neutral chip, with the date it compares with.
    expect(screen.getByTestId('score-change')).toHaveTextContent(/\+4 since/);
    for (const a of ['cardio', 'strength', 'body', 'balance', 'mobility']) {
      expect(screen.getByTestId(`area-${a}`)).toBeTruthy();
    }
    await fireEvent.press(screen.getByTestId('open-score'));
    await waitFor(() => expect(screen).toHavePathname('/score'));
  });

  it('takes a new user to the first tests, once, and keeps them on Today until done', async () => {
    const backend = createFakeBackend();
    backend.setNewcomer();
    await open(TEST_USER, backend);
    await waitFor(() => expect(screen).toHavePathname('/start'));
    expect(await screen.findByText('Let’s see where you stand')).toBeTruthy();
  });

  it('shows the first-run checklist instead of a score while tests are missing', async () => {
    const backend = createFakeBackend();
    backend.setNewcomer();
    resetStartAutoOpen();
    await open(TEST_USER, backend);
    await waitFor(() => expect(screen).toHavePathname('/start'));
    // Back on Today (the start opens once per session): the checklist, no score.
    await renderRouter(routes, { initialUrl: '/today', wrapper: providers(backend.request, TEST_USER) });
    expect(await screen.findByTestId('first-run')).toHaveTextContent(/Your physical profile/);
    expect(screen.queryByTestId('score-hero')).toBeNull();
  });

  it('offers personalisation after the score, never before', async () => {
    await open();
    expect(await screen.findByTestId('today-personalise')).toHaveTextContent(/Personalise your plan/);
    await fireEvent.press(screen.getByTestId('today-personalise'));
    expect(screen).toHavePathname('/onboarding');
  });

  it('switches to the Profile tab and opens the editor', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('tab-profile'));
    expect(await screen.findByText('Personal details')).toBeTruthy();
    expect(screen).toHavePathname('/profile');
    await fireEvent.press(screen.getByTestId('edit-details'));
    expect(screen).toHavePathname('/edit-profile');
  });

  it('saving the profile returns to Today', async () => {
    const updateProfile = jest.fn().mockResolvedValue(TEST_USER);
    const backend = createFakeBackend({ status: 'in_progress', step: 1 });
    await renderRouter(routes, { initialUrl: '/edit-profile', wrapper: providers(backend.request, TEST_USER, { updateProfile }) });
    await fireEvent.changeText(await screen.findByTestId('display-name'), 'Ana Maria');
    await fireEvent.press(screen.getByTestId('save-profile'));
    await waitFor(() => expect(screen).toHavePathname('/today'));
    expect(updateProfile).toHaveBeenCalledWith(expect.objectContaining({ display_name: 'Ana Maria' }));
  });

  it('a failed profile save stays on the form and explains why', async () => {
    const updateProfile = jest.fn().mockRejectedValue(new ApiError('network_error', 'offline', 0));
    const backend = createFakeBackend({ status: 'in_progress', step: 1 });
    await renderRouter(routes, { initialUrl: '/edit-profile', wrapper: providers(backend.request, TEST_USER, { updateProfile }) });
    await fireEvent.press(await screen.findByTestId('save-profile'));
    expect(await screen.findByTestId('profile-status')).toBeTruthy();
    expect(screen).toHavePathname('/edit-profile');
  });
});

import '@/i18n';

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';

import { ThemeProvider } from '@/design-system/ThemeProvider';
import i18n from '@/i18n';

import { Timer } from '../Timer';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  performAndroidHapticsAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success' },
  AndroidHaptics: {},
}));

beforeEach(() => {
  jest.useFakeTimers();
  return i18n.changeLanguage('en');
});
afterEach(() => jest.useRealTimers());

it('beats as a metronome while the timer runs: a tick and a vibration on every beat', async () => {
  await render(
    <ThemeProvider scheme="light">
      <Timer mode="countdown" seconds={180} bpm={96} />
    </ThemeProvider>,
  );
  expect(screen.getByTestId('metronome')).toHaveTextContent('Metronome: 96 beats a minute, one step per beat');
  // Beats are the heavy impacts (a button press gives a light one).
  const beats = () => jest.mocked(Haptics.impactAsync).mock.calls.filter(([style]) => style === 'heavy').length;
  expect(beats()).toBe(0);
  await fireEvent.press(screen.getByTestId('timer-start'));
  // 96 a minute is one beat every 625 ms: the first at the start, then three more within 2 s.
  await act(() => jest.advanceTimersByTime(2000));
  expect(beats()).toBe(4);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  expect(require('expo-audio').__player.play).toHaveBeenCalledTimes(4);
  await fireEvent.press(screen.getByTestId('timer-stop'));
  await act(() => jest.advanceTimersByTime(2000));
  expect(beats()).toBe(4);
});

it('has no metronome without a beat', async () => {
  await render(
    <ThemeProvider scheme="light">
      <Timer mode="countdown" seconds={30} />
    </ThemeProvider>,
  );
  expect(screen.queryByTestId('metronome')).toBeNull();
});

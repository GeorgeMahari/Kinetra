import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ThemeProvider } from '@/design-system/ThemeProvider';
import '@/i18n';

import { UpdateNotice } from '../UpdateNotice';

const mockState = { enabled: true, pending: false };
const mockReload = jest.fn();

jest.mock('expo-updates', () => ({
  get isEnabled() {
    return mockState.enabled;
  },
  useUpdates: () => ({ isUpdatePending: mockState.pending }),
  reloadAsync: () => mockReload(),
}));

async function show() {
  await render(
    <ThemeProvider>
      <UpdateNotice />
    </ThemeProvider>,
  );
}

beforeEach(() => {
  mockState.enabled = true;
  mockState.pending = false;
  mockReload.mockReset().mockResolvedValue(undefined);
});

it('stays hidden while no update is waiting', async () => {
  await show();
  expect(screen.queryByTestId('update-notice')).toBeNull();
});

it('stays hidden when updates are disabled (development, Expo Go)', async () => {
  mockState.enabled = false;
  mockState.pending = true;
  await show();
  expect(screen.queryByTestId('update-notice')).toBeNull();
});

it('says a downloaded update starts next time, and restarts on request', async () => {
  mockState.pending = true;
  await show();
  expect(screen.getByTestId('update-notice')).toBeTruthy();
  fireEvent.press(screen.getByTestId('update-restart'));
  await waitFor(() => expect(mockReload).toHaveBeenCalledTimes(1));
});

it('keeps the app usable if the restart fails', async () => {
  mockState.pending = true;
  mockReload.mockRejectedValue(new Error('no'));
  await show();
  fireEvent.press(screen.getByTestId('update-restart'));
  await waitFor(() => expect(mockReload).toHaveBeenCalled());
  expect(screen.getByTestId('update-notice')).toBeTruthy();
});

/**
 * D58: after sign-up only the email-code screen exists until the code is confirmed; then the app
 * opens. An older account gets a code sent when the screen opens. Real route tree and providers.
 */
import '@/i18n';

import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { tokenStorage } from '@/features/auth/tokenStorage';
import i18n from '@/i18n';

jest.mock('@/features/auth/tokenStorage', () => {
  let value: string | null = null;
  return {
    tokenStorage: {
      get: async () => value,
      set: async (v: string) => {
        value = v;
      },
      clear: async () => {
        value = null;
      },
    },
  };
});

const APP_DIR = './src/app';
const TOKENS = { access_token: 'a', refresh_token: 'r', token_type: 'bearer', expires_in: 900 };
const year = new Date().getFullYear();

let verified = false;
let createdAt = new Date().toISOString();
let sent: string[] = [];

const me = () => ({
  id: 'u1',
  email: 'ana@example.com',
  email_verified: verified,
  email_verification_required: !verified,
  preferred_locale: 'en',
  created_at: createdAt,
  parental_consent: 'not_required',
  profile: { display_name: null, date_of_birth: `${year - 30}-01-01`, age: 30, sex_for_norms: null, height_cm: null },
});

function json(body: unknown, status = 200) {
  return Promise.resolve({ ok: status < 300, status, json: () => Promise.resolve(body) } as Response);
}

function api(url: string, init?: RequestInit): Promise<Response> {
  const path = url.replace(/^.*\/api\/v1/, '');
  const method = init?.method ?? 'GET';
  if (path === '/health/ready') return json({ status: 'ok', database: 'ok', version: '0.1.0' });
  if (method === 'POST' && path === '/auth/register') return json(TOKENS, 201);
  if (method === 'POST' && (path === '/auth/login' || path === '/auth/refresh')) return json(TOKENS);
  if (path === '/me') return json(me());
  if (method === 'POST' && path.startsWith('/auth/email/verify/request')) {
    sent.push(path);
    return Promise.resolve({ ok: true, status: 204, json: () => Promise.resolve(null) } as Response);
  }
  if (method === 'POST' && path === '/auth/email/verify/confirm') {
    const { code } = JSON.parse(String(init?.body));
    if (code !== '123456') return json({ error: { code: 'invalid_code' } }, 400);
    verified = true;
    return Promise.resolve({ ok: true, status: 204, json: () => Promise.resolve(null) } as Response);
  }
  // Unconfirmed account: the API refuses everything else, like the real one.
  if (!verified) return json({ error: { code: 'email_unverified' } }, 403);
  if (path === '/onboarding') return json({ status: 'completed', step: 0, draft: {}, completed_at: '2026-11-13T10:00:00Z' });
  if (path === '/onboarding/summary') return json({ completed_at: null, goals: [], readiness: null, priorities: [], rules_version: 'x' });
  if (path === '/dashboard' || path === '/progression') return json({ error: { code: 'internal_error' } }, 500);
  return json({ error: { code: 'not_found' } }, 404);
}

beforeEach(async () => {
  verified = false;
  createdAt = new Date().toISOString();
  sent = [];
  globalThis.fetch = jest.fn(api) as unknown as typeof fetch;
  await tokenStorage.clear().catch(() => undefined);
  return i18n.changeLanguage('en');
});

it('after sign-up only the code screen shows; a wrong code is refused, the right one opens the app', async () => {
  await renderRouter(APP_DIR, { initialUrl: '/sign-up' });
  await fireEvent.changeText(await screen.findByTestId('email'), 'ana@example.com');
  await fireEvent.changeText(screen.getByTestId('password'), 'blue tram over the river');
  await fireEvent.changeText(screen.getByTestId('dob-day'), '1');
  await fireEvent.changeText(screen.getByTestId('dob-month'), '1');
  await fireEvent.changeText(screen.getByTestId('dob-year'), String(year - 30));
  await fireEvent.press(screen.getByTestId('consent'));
  await fireEvent.press(screen.getByTestId('submit'));

  await waitFor(() => expect(screen).toHavePathname('/confirm-email'));
  expect(await screen.findByTestId('confirm-body')).toHaveTextContent(/ana@example\.com/);
  // On opening, the screen asks only for a code if none is valid (sign-up's still is, server-side).
  await waitFor(() => expect(sent).toEqual(['/auth/email/verify/request?if_none=1']));

  await fireEvent.changeText(screen.getByTestId('confirm-code'), '000000');
  await fireEvent.press(screen.getByTestId('confirm-submit'));
  expect(await screen.findByTestId('confirm-message')).toHaveTextContent(/wrong or has expired/);

  await fireEvent.changeText(screen.getByTestId('confirm-code'), '123456');
  await fireEvent.press(screen.getByTestId('confirm-submit'));
  await waitFor(() => expect(screen).toHavePathname('/today'));
  // The first test here transforms the whole route tree; on a cold cache that alone takes ~15 s.
}, 60_000);

it('the screen asks for a code on opening (if none is valid), and can ask for a new one', async () => {
  createdAt = '2026-11-01T10:00:00Z';
  await tokenStorage.set('r');
  await renderRouter(APP_DIR, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/confirm-email'));
  await waitFor(() => expect(sent).toHaveLength(1));

  await fireEvent.press(screen.getByTestId('confirm-resend'));
  expect(await screen.findByTestId('confirm-message')).toHaveTextContent(/new code is on its way/);
  expect(sent).toEqual(['/auth/email/verify/request?if_none=1', '/auth/email/verify/request']);
});

it('a confirmed account never sees the code screen', async () => {
  verified = true;
  await tokenStorage.set('r');
  await renderRouter(APP_DIR, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/today'));
  expect(sent).toEqual([]);
});

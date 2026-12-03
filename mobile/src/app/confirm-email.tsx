/**
 * Shown instead of the app until the account's email is confirmed with the 6-digit code (D58). The API
 * refuses everything else as well. This screen can check a code, send a new one, or sign out.
 * Registration has just sent a code; an older account opening the app for the first time since the
 * rule began gets one sent here, once.
 */
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { errorMessage } from '@/api/errorMessage';
import { useAuth } from '@/features/auth/AuthProvider';
import { AppText } from '@/design-system/AppText';
import { AuthHeader } from '@/features/auth/AuthHeader';
import { Button } from '@/components/forms/Button';
import { Card } from '@/components/layout/Card';
import { Notice } from '@/components/feedback/Notice';
import { Screen } from '@/components/layout/Screen';
import { TextField } from '@/components/forms/TextField';
import { useTheme } from '@/design-system/ThemeProvider';

type Message = { tone: 'error' | 'success' | 'info'; message: string } | null;

/** Registration sends the first code itself; within this window the screen does not send another. */
const JUST_REGISTERED_MS = 5 * 60_000;

export default function ConfirmEmail() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { user, request, refreshUser, signOut } = useAuth();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<Message>(null);
  const [busy, setBusy] = useState<'verify' | 'resend' | 'signOut' | null>(null);

  const run = async (kind: NonNullable<typeof busy>, fn: () => Promise<Message>) => {
    setBusy(kind);
    setMsg(null);
    try {
      setMsg(await fn());
    } catch (err) {
      setMsg({ tone: 'error', message: errorMessage(t, err) });
    } finally {
      setBusy(null);
    }
  };

  // An account made before this rule never got a code: send one when the screen first opens.
  const sentOnOpen = useRef(false);
  useEffect(() => {
    if (!user || sentOnOpen.current) return;
    sentOnOpen.current = true;
    if (Date.now() - new Date(user.created_at).getTime() < JUST_REGISTERED_MS) return;
    request('/auth/email/verify/request', { method: 'POST' }).catch((err: unknown) =>
      setMsg({ tone: 'error', message: errorMessage(t, err) }),
    );
  }, [user, request, t]);

  if (!user) return null;

  return (
    <Screen>
      <View style={{ gap: spacing.xl }}>
        <AuthHeader title={t('auth.confirmTitle')} titleTestID="confirm-title">
          <AppText color="onShell" testID="confirm-body">
            {t('auth.confirmBody', { email: user.email })}
          </AppText>
        </AuthHeader>

        <Card>
          {msg ? <Notice testID="confirm-message" {...msg} /> : null}
          <TextField
            testID="confirm-code"
            label={t('auth.code')}
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            inputMode="numeric"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            style={{ fontSize: 26, letterSpacing: 10, textAlign: 'center', fontVariant: ['tabular-nums'] }}
          />
          <Button
            testID="confirm-submit"
            label={t('auth.verifySubmit')}
            loading={busy === 'verify'}
            disabled={code.length !== 6 || busy !== null}
            onPress={() =>
              void run('verify', async () => {
                await request('/auth/email/verify/confirm', { method: 'POST', body: { code } });
                // The refreshed profile no longer needs the code, so the app replaces this screen.
                await refreshUser();
                return null;
              })
            }
          />
          <AppText variant="caption" color="textMuted">
            {t('auth.confirmSpam')}
          </AppText>
          <Button
            testID="confirm-resend"
            variant="secondary"
            label={t('auth.resendCode')}
            loading={busy === 'resend'}
            disabled={busy !== null}
            onPress={() =>
              void run('resend', async () => {
                await request('/auth/email/verify/request', { method: 'POST' });
                setCode('');
                return { tone: 'success', message: t('auth.confirmSent', { email: user.email }) };
              })
            }
          />
        </Card>

        <Button
          testID="confirm-sign-out"
          variant="ghost"
          label={t('auth.signOut')}
          loading={busy === 'signOut'}
          disabled={busy !== null}
          onPress={() =>
            void run('signOut', async () => {
              await signOut();
              return null;
            })
          }
        />
      </View>
    </Screen>
  );
}

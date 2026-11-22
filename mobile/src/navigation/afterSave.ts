import { router } from 'expo-router';

import type { TestCode } from '@/api/assessments';
import { markFirstRun } from '@/features/score/session';

/** After something is saved: drop the screens above the tabs and show Today. */
export function goHome(): void {
  router.dismissTo('/today');
}

/** After a result is saved: open the next test's instructions with Today underneath, so Back goes home. */
export function goToTest(code: TestCode): void {
  router.dismissTo('/today');
  router.push({ pathname: '/test/[code]', params: { code } });
}

/** After the last first-run test: show the Physical Score with Today underneath. */
export function goToScore(): void {
  markFirstRun(false);
  router.dismissTo('/today');
  router.push('/score');
}

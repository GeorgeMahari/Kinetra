import type { TestCode } from '@/api/assessments';
import type { ScoreArea } from '@/api/score';
import type { DimensionKey } from '@/features/dimensions/dimensions';

/** Each area shows the icon of its main dimension, so it reads the same everywhere. */
export const AREA_DIMENSION: Record<ScoreArea, DimensionKey> = {
  cardio: 'cardio',
  strength: 'strength',
  body: 'body',
  balance: 'balance',
  mobility: 'mobility',
};

/** About how long each first-run test takes, instructions included. */
export const TEST_MINUTES: Partial<Record<TestCode, number>> = {
  body_measurements: 2,
  resting_hr: 2,
  hrr_step: 5,
  pushups: 2,
  chair_stand_30s: 1,
  single_leg_stance: 2,
  sit_reach: 2,
};

import type { TestCode } from '@/api/assessments';
import type { ScoreArea } from '@/api/score';
import type { BlazeSpec } from '@/components/brand/Blaze';
import { DIMENSIONS } from '@/features/dimensions/dimensions';

const blazeOf = (key: (typeof DIMENSIONS)[number]['key']): BlazeSpec => DIMENSIONS.find((d) => d.key === key)!.blaze;

/** Each area wears the blaze of its main dimension, so it reads as the same trail everywhere. */
export const AREA_BLAZE: Record<ScoreArea, BlazeSpec> = {
  cardio: blazeOf('cardio'),
  strength: blazeOf('strength'),
  body: blazeOf('body'),
  balance: blazeOf('balance'),
  mobility: blazeOf('mobility'),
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

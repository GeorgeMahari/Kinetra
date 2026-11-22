import type { Intensity, TestCode } from './assessments';
import type { ActivityLevel, DimensionCode, ReadinessQuestion } from './onboarding';

/** The five areas of the Physical Score, in the order the API returns them (SCORE.md). */
export const SCORE_AREAS = ['cardio', 'strength', 'body', 'balance', 'mobility'] as const;
export type ScoreArea = (typeof SCORE_AREAS)[number];

export interface AreaScore {
  area: ScoreArea;
  weight: number;
  /** rated: a norm judged it; not_rated: measured, but no norm covers this person; not_measured. */
  status: 'rated' | 'not_rated' | 'not_measured';
  score: number | null;
  dimensions: { dimension: DimensionCode; score: number | null }[];
}

export interface BatteryItem {
  test_code: TestCode;
  area: ScoreArea;
  done: boolean;
  /** When this test was last done, and whether it is due again (28 days later). */
  last_at?: string | null;
  due?: boolean;
}

export interface PhysicalScore {
  version: string;
  /** 0–100; null until the battery is complete and norms cover enough of it. */
  score: number | null;
  complete: boolean;
  rated_weight: number;
  min_rated_weight: number;
  intensity_ceiling: Intensity | null;
  areas: AreaScore[];
  battery: BatteryItem[];
  previous: { score: number; as_of: string } | null;
  change: number | null;
  last_tested_at: string | null;
  retest_due_at: string | null;
  computed_at: string;
}

export interface ScreeningAnswers {
  readiness: Partial<Record<ReadinessQuestion, boolean>>;
  activity_level: ActivityLevel;
  exercise_sessions_per_week: number;
}

export interface ScreeningOutcome {
  result: 'clear' | 'caution' | 'consult';
  intensity_ceiling: Intensity;
  reasons: string[];
  answered_at: string;
  version: string;
}

type Request = <T>(path: string, options?: { method?: 'GET' | 'POST' | 'PUT'; body?: unknown }) => Promise<T>;

export function scoreApi(request: Request) {
  return {
    score: () => request<PhysicalScore>('/score'),
    screen: (answers: ScreeningAnswers) =>
      request<ScreeningOutcome>('/onboarding/screening', { method: 'POST', body: answers }),
  };
}

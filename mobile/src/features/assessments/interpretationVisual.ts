/**
 * Turns an engine interpretation into the visual that shows it: a band bar, either the norm's own
 * categories or, for percentile norms, a plain five-step scale. Only the label/percentile the engine produced is used;
 * band order is the norm's own order (numeric order for BMI and waist-to-height, which carry no "better"
 * direction in the bar's colours beyond position).
 */
import type { TFunction } from 'i18next';

import type { Interpretation } from '@/api/assessments';
import type { Band } from '@/components/data/BandBar';

const BANDS: Record<string, string[]> = {
  csep_path_pushups: ['csep_needs_improvement', 'csep_fair', 'csep_good', 'csep_very_good', 'csep_excellent'],
  ymca_3min_step: [
    'ymca_very_poor',
    'ymca_poor',
    'ymca_below_average',
    'ymca_average',
    'ymca_above_average',
    'ymca_good',
    'ymca_excellent',
  ],
  springer_2007_upst: ['springer_below_normal', 'springer_low_normal', 'springer_normal', 'springer_typical'],
  who_bmi_adults: ['who_underweight', 'who_normal', 'who_overweight', 'who_obesity'],
  nice_ng246_whtr: ['nice_healthy', 'nice_increased', 'nice_high'],
};

/**
 * Percentiles mean little to most people, so a percentile norm is shown on a plain five-step scale.
 * Steps by percentile (higher is always better): under 10, 10-25, 25-75 (the middle half), 75-90, 90+.
 */
export const PLAIN_LEVELS = ['plain_1', 'plain_2', 'plain_3', 'plain_4', 'plain_5'] as const;
export function plainLevel(percentile: number): number {
  return percentile < 10 ? 0 : percentile < 25 ? 1 : percentile < 75 ? 2 : percentile < 90 ? 3 : 4;
}
/** FRIEND's percentile bands on the same plain scale. */
const FRIEND_PLAIN: Record<string, number> = {
  below_p5: 0, p5_10: 0, p10_25: 1, p25_50: 2, p50_75: 2, p75_90: 3, p90_95: 4, above_p95: 4,
};
/** The plain step of a percentile-type interpretation, or null for a category norm. */
export function plainStep(it: Interpretation): number | null {
  if (it.scheme === 'percentile' && typeof it.detail.percentile === 'number') return plainLevel(it.detail.percentile);
  if (it.reference_id === 'friend_2015_treadmill' && it.label in FRIEND_PLAIN) return FRIEND_PLAIN[it.label]!;
  return null;
}

export type InterpretationVisual =
  | { kind: 'band'; bands: Band[]; active: number; caption: string };

export function interpretationVisual(t: TFunction, it: Interpretation | null): InterpretationVisual | null {
  if (!it) return null;
  const tr = t as unknown as (key: string, o?: Record<string, unknown>) => string;
  const source = tr(`viz.source.${it.reference_id}`, { defaultValue: '' });
  const age = it.detail.age_group;
  const sex = it.detail.sex;
  const group = age && sex ? tr(sex === 'female' ? 'viz.groupFemale' : 'viz.groupMale', { age }) : age ? tr('viz.groupAge', { age }) : '';
  const caption = [source, group].filter(Boolean).join(' · ');
  const plain = plainStep(it);
  if (plain !== null) {
    return {
      kind: 'band',
      bands: PLAIN_LEVELS.map((key) => ({ key, label: tr(`viz.band.${key}`) })),
      active: plain,
      caption,
    };
  }
  const order = BANDS[it.reference_id];
  const active = order ? order.indexOf(it.label) : -1;
  if (!order || active < 0) return null;
  return {
    kind: 'band',
    bands: order.map((key) => ({ key, label: tr(`viz.band.${key}`) })),
    active,
    caption,
  };
}

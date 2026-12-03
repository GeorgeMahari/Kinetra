import '@/i18n';

import { fireEvent, render, screen } from '@testing-library/react-native';

import type { TestResult } from '@/api/assessments';
import i18n from '@/i18n';
import { ThemeProvider } from '@/design-system/ThemeProvider';

import { formatNumber, ResultView } from '../ResultView';

const COOPER: TestResult = {
  id: 'c1',
  test_code: 'cooper_12min',
  test_version: '1',
  dimension: 'cardio',
  protocol_key: 'cooper_12min|1|mode=run',
  performed_at: '2026-11-12T12:00:00Z',
  status: 'completed',
  inputs: { distance_m: 2500, mode: 'run' },
  indicators: [
    { code: 'distance_12min', value: 2500, unit: 'm', provenance: 'measured', interpretation: null, notes: ['mode_run'], reference_ids: [] },
    {
      code: 'vo2max_estimated',
      value: 44.6,
      unit: 'mL/kg/min',
      provenance: 'estimated',
      interpretation: { reference_id: 'friend_2015_treadmill', scheme: 'percentile_band', label: 'p50_75', detail: { age_group: '30-39', sex: 'male' } },
      notes: ['estimate_not_measurement'],
      reference_ids: ['cooper_1968', 'friend_2015_treadmill'],
    },
  ],
  headline: 'vo2max_estimated',
  engine_version: 'engine-1',
  references: [{ id: 'friend_2015_treadmill', citation: 'Kaminsky LA et al. 2015', url: 'https://example.org', note: '' }],
};

const themed = (ui: React.ReactElement) => <ThemeProvider scheme="light">{ui}</ThemeProvider>;

beforeEach(() => i18n.changeLanguage('en'));

describe('ResultView', () => {
  it('labels provenance and explains the comparison with its source', async () => {
    await render(themed(<ResultView result={COOPER} />));
    expect(screen.getByTestId('value-vo2max_estimated')).toHaveTextContent('44.6 mL/kg/min');
    expect(screen.getByTestId('provenance-estimated')).toHaveTextContent('Estimated');
    // Only an estimate is flagged; a measured value carries no badge.
    expect(screen.queryByTestId('provenance-measured')).toBeNull();
    expect(screen.getByTestId('interpretation-vo2max_estimated')).toHaveTextContent('Compared with men aged 30-39: average.');
    // FRIEND's percentile bands are shown on the plain five-step scale, the person's step active.
    expect(screen.getByTestId('bands-vo2max_estimated')).toHaveProp('accessibilityLabel', expect.stringContaining('Average: step 3 of 5'));
    expect(screen.getByTestId('result-headline')).toHaveTextContent('44.6');
    // Sources open on demand.
    expect(screen.queryByText('Kaminsky LA et al. 2015')).toBeNull();
    await fireEvent.press(screen.getByTestId('result-sources-toggle'));
    expect(screen.getByText('Kaminsky LA et al. 2015')).toBeTruthy();
    expect(screen.queryByTestId('no-comparison')).toBeNull();
  });

  it('shows a missing value as unknown, never as zero', async () => {
    const stopped: TestResult = {
      ...COOPER,
      status: 'stopped_early',
      indicators: [{ ...COOPER.indicators[1]!, value: null, interpretation: null, notes: ['not_estimated_stopped_early'] }],
      references: [],
    };
    await render(themed(<ResultView result={stopped} />));
    expect(screen.getByTestId('value-vo2max_estimated')).toHaveTextContent('—');
    expect(screen.getByText('Not estimated: the estimate needs a full 12 minutes.')).toBeTruthy();
    expect(screen.getByText('Incomplete (stopped early)')).toBeTruthy();
    expect(screen.getByTestId('no-comparison')).toBeTruthy();
  });

  it('places a percentile-norm result within its group and flags an approximate norm', async () => {
    const sitReach: TestResult = {
      ...COOPER,
      id: 's1',
      test_code: 'sit_reach',
      dimension: 'mobility',
      inputs: { reach_cm: 6 },
      indicators: [
        {
          code: 'sit_reach_cm',
          value: 6,
          unit: 'cm',
          provenance: 'measured',
          interpretation: {
            reference_id: 'chms_2019_sit_reach',
            scheme: 'percentile',
            label: 'percentile',
            detail: { percentile: 75.2, age_group: '20-24', sex: 'male' },
          },
          notes: ['approximate_reference'],
          reference_ids: ['chms_2019_sit_reach'],
        },
      ],
      headline: 'sit_reach_cm',
      engine_version: 'engine-2',
      references: [],
    };
    await render(themed(<ResultView result={sitReach} />));
    expect(screen.getByTestId('interpretation-sit_reach_cm')).toHaveTextContent(
      'Compared with men aged 20-24: above average.',
    );
    // Percentiles stay behind the scenes: the person sees a plain step, not "percentile 75".
    expect(screen.getByTestId('bands-sit_reach_cm')).toHaveProp('accessibilityLabel', expect.stringContaining('Above average: step 4 of 5'));
    expect(screen.queryByText(/percentile/i)).toBeNull();
    expect(screen.getByText(/Approximate norm/)).toBeTruthy();
  });

  it('formats numbers for the language', () => {
    expect(formatNumber(44.6, 'ro', 'mL/kg/min')).toBe('44,6');
    expect(formatNumber(0.46, 'en', 'ratio')).toBe('0.46');
  });
});

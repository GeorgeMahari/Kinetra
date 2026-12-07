import { checkNumber, FORMS, missingRequired, parseForm } from '../forms';

describe('parseForm', () => {
  it('converts valid values, accepting a decimal comma', () => {
    expect(parseForm(FORMS.body_measurements, { weight_kg: '72,5', waist_cm: '81' })).toEqual({
      inputs: { weight_kg: 72.5, waist_cm: 81 },
      errors: {},
    });
  });

  it('leaves optional empty fields out instead of inventing a value', () => {
    const r = parseForm(FORMS.body_measurements, { weight_kg: '70' });
    expect(r.inputs).toEqual({ weight_kg: 70 });
    expect('waist_cm' in r.inputs).toBe(false);
  });

  it('flags required, out-of-range and malformed values', () => {
    const r = parseForm(FORMS.hrr_step, { hr_end: '300', hr_60: '12.5' });
    expect(r.errors).toEqual({ recovery_mode: 'required', hr_end: 'outOfRange', hr_60: 'outOfRange' });
  });

  it('rejects too many decimals and non-numbers', () => {
    expect(parseForm(FORMS.sit_reach, { reach_cm: '3.25' }).errors).toEqual({ reach_cm: 'outOfRange' });
    expect(parseForm(FORMS.plank, { seconds: 'abc' }).errors).toEqual({ seconds: 'outOfRange' });
  });

  it('accepts negative reach and zero repetitions as real results', () => {
    expect(parseForm(FORMS.sit_reach, { reach_cm: '-6.5' }).inputs).toEqual({ reach_cm: -6.5 });
    expect(parseForm(FORMS.pushups, { variant: 'knees', reps: '0' }).inputs).toEqual({ variant: 'knees', reps: 0 });
  });

  it('reads the minus signs some keyboards type instead of a hyphen, and a space after the sign', () => {
    for (const raw of ['−6', '–6', '- 6', ' -6,0 ']) {
      expect(parseForm(FORMS.sit_reach, { reach_cm: raw }).inputs).toEqual({ reach_cm: -6 });
      expect(checkNumber(FORMS.sit_reach.fields[0] as Parameters<typeof checkNumber>[0], raw)).toBeNull();
    }
  });

  it('mirrors the pulling test limits: a 0-rep baseline is valid, the variant is required', () => {
    expect(parseForm(FORMS.pulls, { variant: 'inverted_row', reps: '0' }).inputs).toEqual({
      variant: 'inverted_row',
      reps: 0,
    });
    expect(parseForm(FORMS.pulls, { reps: '101' }).errors).toEqual({ variant: 'required', reps: 'outOfRange' });
  });

  it('defaults booleans to false', () => {
    expect(parseForm(FORMS.chair_stand_30s, { reps: '12' }).inputs).toEqual({ reps: 12, used_arms: false });
  });
});

describe('checks as the person types', () => {
  const bpm = FORMS.resting_hr.fields[0] as Extract<(typeof FORMS.resting_hr.fields)[number], { kind: 'int' }>;

  it('refuses an impossible value, such as a resting pulse of 300', () => {
    expect(checkNumber(bpm, '300')).toBe('outOfRange');
    expect(checkNumber(bpm, '12')).toBe('outOfRange');
    expect(checkNumber(bpm, 'abc')).toBe('outOfRange');
    expect(checkNumber(bpm, '64')).toBeNull();
    expect(checkNumber(bpm, '')).toBeNull(); // empty is the Save button's business
  });

  it('keeps Save waiting until every required field has a value', () => {
    expect(missingRequired(FORMS.resting_hr, {})).toBe(true);
    expect(missingRequired(FORMS.resting_hr, { bpm: '64' })).toBe(true); // the method is required too
    expect(missingRequired(FORMS.resting_hr, { bpm: '64', method: 'manual_pulse' })).toBe(false);
    // Optional fields never hold it back.
    expect(missingRequired(FORMS.body_measurements, { weight_kg: '70' })).toBe(false);
  });
});

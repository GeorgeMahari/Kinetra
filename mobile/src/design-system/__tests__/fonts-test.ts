import { fontFamilyFor } from '../tokens';

describe('the font follows the language', () => {
  it('uses Plus Jakarta Sans for English and Romanian', () => {
    expect(fontFamilyFor('en')[700]).toBe('PlusJakartaSans_700Bold');
    expect(fontFamilyFor('ro')[400]).toBe('PlusJakartaSans_400Regular');
    expect(fontFamilyFor(undefined)[600]).toBe('PlusJakartaSans_600SemiBold');
  });

  it('uses Manrope for Russian, which has Cyrillic', () => {
    expect(fontFamilyFor('ru')).toEqual({
      400: 'Manrope_400Regular',
      500: 'Manrope_500Medium',
      600: 'Manrope_600SemiBold',
      700: 'Manrope_700Bold',
    });
  });
});

import { useTranslation } from 'react-i18next';

import { fontFamilyFor, type FontFamilyMap } from './tokens';

/** The font faces for the app's current language (it re-renders when the language changes). */
export function useFontFamily(): FontFamilyMap {
  const { i18n } = useTranslation();
  return fontFamilyFor(i18n.resolvedLanguage);
}

import { LEARN_URL, TIKTOK_URL } from './data/site';
import { useUoLocale } from './i18n';
import { savedUrl, useThemeValues } from './themeSettings';

/**
 * The outside addresses the UOCTC pages open, from the merchant's theme settings. A store that
 * never saved a setting keeps the address the theme had before it (`LEARN_URL`, `TIKTOK_URL`,
 * also the settings' defaults in twilight.json); a setting saved empty, or with anything but a
 * web address, is '' and its link is not shown.
 */

/** The learning platform: «منصة التعلم ↗» in the footer and the Learning page's button. */
export function useLearningUrl(): string {
  return savedUrl(useThemeValues().learning_platform_url, useUoLocale(), LEARN_URL);
}

/** The videos: «شاهد المحتوى» on the Certifications and Resources pages. */
export function useVideosUrl(): string {
  return savedUrl(useThemeValues().certifications_videos_url, useUoLocale(), TIKTOK_URL);
}

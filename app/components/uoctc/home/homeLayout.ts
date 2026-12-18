/**
 * The centre's home blocks by the path the store gives them (twilight.json `home.uoctc-…`, the
 * engine's loader drops `home.`): the hero, «كيف يمكننا مساعدتك؟» and «اتخذ قرارك المهني بمعرفة».
 */
export const UOCTC_HOME_BLOCKS = ['uoctc-hero', 'uoctc-needs', 'uoctc-knowledge'] as const;

/** The theme setting (twilight.json, a switch, on by default) that draws them while none is placed. */
export const UOCTC_HOME_SETTING = 'uoctc_home_sections';

/**
 * Whether the merchant placed any of the centre's home blocks. Until they place one, the home
 * draws all three with their defaults above the store's blocks; once they place one, the home
 * shows the blocks they placed, where they placed them.
 */
export function placesUoctcHome(blocks: readonly { path?: unknown }[]): boolean {
  return blocks.some((block) =>
    (UOCTC_HOME_BLOCKS as readonly string[]).includes(String(block.path).replace(/^home\./, ''))
  );
}

/** A switch the merchant saved off, in any shape a store may send it. */
function switchedOff(value: unknown): boolean {
  return value === false || value === 0 || value === '0' || value === 'false';
}

/**
 * Whether the home draws the centre's three sections with their defaults: while the merchant
 * placed none of them, unless they turned the switch (`setting`, the saved value) off.
 */
export function drawsUoctcDefaults(blocks: readonly { path?: unknown }[], setting: unknown): boolean {
  return !switchedOff(setting) && !placesUoctcHome(blocks);
}

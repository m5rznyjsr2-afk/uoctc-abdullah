import type { CSSProperties } from 'react';

/**
 * Logos in one set of a moving strip: enough to cover the widest strip (about 1,350px at some
 * 190px a logo), so a loop of one, two or three logos still runs without a gap.
 */
export const LOOP_MIN = 10;

/** Seconds for one logo to pass: the strip keeps the same pace however many logos it has. */
const SECONDS_PER_LOGO = 3.5;

/** One place in a moving strip's set. `copy` marks a repeat, there only to fill the loop. */
export interface LoopEntry<T> {
  item: T;
  copy: boolean;
}

/**
 * Every strip moves, whatever the number of logos: the merchant's logos, repeated until the set
 * holds at least `LOOP_MIN`. The repeats are skipped by screen readers and hidden, with the
 * loop's second set, when the visitor asks for reduced motion.
 */
export function loopSet<T>(items: readonly T[]): LoopEntry<T>[] {
  if (!items.length) return [];
  const rounds = Math.ceil(LOOP_MIN / items.length);
  return Array.from({ length: rounds }, (_, round) =>
    items.map((item) => ({ item, copy: round > 0 }))
  ).flat();
}

/** The track's pace: one set takes `SECONDS_PER_LOGO` a logo to pass. */
export function loopStyle(set: readonly unknown[]): CSSProperties {
  return { animationDuration: `${set.length * SECONDS_PER_LOGO}s` };
}

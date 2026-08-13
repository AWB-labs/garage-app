import { useLanguage } from '@/i18n';
import { isRTLLanguage } from '@/i18n/language';

/**
 * Layout direction, derived from the language.
 *
 * Garage flips at the Yoga level, not the native one. The root view carries an
 * explicit `direction` style ('ltr' | 'rtl'), Fabric hands it to Yoga, and every
 * `flexDirection: 'row'`, `start`, `end`, `marginStart`, `paddingEnd` under it
 * resolves against that. Switching language is therefore a re-render, with no
 * `I18nManager.forceRTL` and no app restart, which also means the two languages
 * can be switched back and forth while somebody is looking at a screen.
 *
 * This is only true because the new architecture is on: the direction prop is
 * parsed in the shared C++ renderer (ReactCommon/.../propsConversions.h), so it
 * behaves the same on both platforms. On the old architecture it was iOS only.
 *
 * Three things Yoga does NOT flip, which is the whole reason this hook exists:
 *
 * - `transform: translateX`. Never mirrored, on any direction. Multiply by `flipX`.
 * - Skia and SVG canvases. They draw in their own coordinate space. Mirror them
 *   deliberately with `mirror`, and only where mirroring is meaningful: the
 *   timeline rail and the ignition car mirror, the gauges do not, because a
 *   gauge is an instrument and instruments read the same in every language.
 * - Anything measured with `measureInWindow`, which returns physical pixels from
 *   the physical left edge of the screen no matter what. Feed those through
 *   `pinLeft` / `pinRight`.
 */
export interface Direction {
  isRTL: boolean;
  /** Yoga layout direction. Set once, on the root view. */
  direction: 'ltr' | 'rtl';
  /** Start-edge text alignment. RN's Text has no 'start', so it is resolved here. */
  textAlign: 'left' | 'right';
  /** End-edge text alignment, for the stamped value column on a spec row. */
  textAlignEnd: 'left' | 'right';
  /** Multiplier for translateX, which RN never mirrors. */
  flipX: 1 | -1;
  /** Mirrors a drawing about its vertical axis. Spread into `transform`. */
  mirror: { scaleX: number }[];
}

export function directionFor(isRTL: boolean): Direction {
  return {
    isRTL,
    direction: isRTL ? 'rtl' : 'ltr',
    textAlign: isRTL ? 'right' : 'left',
    textAlignEnd: isRTL ? 'left' : 'right',
    flipX: isRTL ? -1 : 1,
    mirror: isRTL ? [{ scaleX: -1 }] : [],
  };
}

const LTR = directionFor(false);
const RTL = directionFor(true);

export function useDirection(): Direction {
  return isRTLLanguage(useLanguage()) ? RTL : LTR;
}

/** Shorthand for the common case. */
export function useIsRTL(): boolean {
  return isRTLLanguage(useLanguage());
}

/**
 * Pins to a physical offset from the left of the screen, whatever the direction.
 *
 * Never write `left:` for this. Under a natively RTL root (an Arabic phone, which
 * is most of this audience) Fabric rewrites every `left` on every node into
 * `start` and every `right` into `end` before layout runs, so a physical `left`
 * silently becomes a logical one and lands on the wrong side. `start`/`end` are
 * left alone by that rewrite and resolve against our own direction, so they are
 * the only edges that mean the same thing on every phone.
 */
export function pinLeft(isRTL: boolean, offset: number) {
  return isRTL ? { end: offset } : { start: offset };
}

/** The mirror of pinLeft: a physical offset from the right of the screen. */
export function pinRight(isRTL: boolean, offset: number) {
  return isRTL ? { start: offset } : { end: offset };
}

/**
 * Chevrons are the one glyph in the set that carries direction rather than
 * meaning, so they are the one glyph that has to be chosen rather than named.
 * "Opens a detail" points along reading order; "goes back" points against it.
 */
export function forwardChevron(isRTL: boolean): 'chevronLeft' | 'chevronRight' {
  return isRTL ? 'chevronLeft' : 'chevronRight';
}

export function backChevron(isRTL: boolean): 'chevronLeft' | 'chevronRight' {
  return isRTL ? 'chevronRight' : 'chevronLeft';
}

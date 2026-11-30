// Hugeicons (free set, @hugeicons/core-free-icons) rendered to inline SVG at build time, so no icon JavaScript ships.
import {
  ArrowRight02Icon, ArrowUpRight01Icon, Call02Icon, Tick02Icon, Cancel01Icon, Add01Icon, Remove01Icon,
  StarIcon, Invoice03Icon, PoundCircleIcon, FavouriteIcon, CheckmarkCircle02Icon, DentalToothIcon, SparklesIcon,
} from '@hugeicons/core-free-icons';

type IconData = readonly (readonly [string, Record<string, unknown>])[];
const kebab = (k: string) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());

export const icons = {
  arrow: ArrowRight02Icon, arrowUpRight: ArrowUpRight01Icon, call: Call02Icon, tick: Tick02Icon, close: Cancel01Icon,
  plus: Add01Icon, minus: Remove01Icon, star: StarIcon, invoice: Invoice03Icon, pound: PoundCircleIcon,
  heart: FavouriteIcon, checkCircle: CheckmarkCircle02Icon, tooth: DentalToothIcon, sparkles: SparklesIcon,
} as const;

/** Inline SVG string for a Hugeicons icon. `fill` turns the outline into a solid shape (used for stars). */
export function svg(icon: unknown, { size = 20, stroke = 1.75, fill = false, cls = '' } = {}) {
  const inner = (icon as IconData)
    .map(([tag, attrs]) => {
      const a: Record<string, unknown> = { ...attrs };
      delete a.key;
      if ('strokeWidth' in a) a.strokeWidth = stroke;
      if (fill) a.fill = 'currentColor';
      return `<${tag} ${Object.entries(a).map(([k, v]) => `${kebab(k)}="${v}"`).join(' ')}/>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"${cls ? ` class="${cls}"` : ''}>${inner}</svg>`;
}

/** The solid star is drawn once in a hidden sprite (put `starSprite` at the top of the page), then reused. */
export const starSprite = svg(icons.star, { stroke: 1, fill: true })
  .replace(/^<svg[^>]*>/, '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="hi-star" viewBox="0 0 24 24">')
  .replace(/<\/svg>$/, '</symbol></svg>');

/** Five solid stars, sized to sit with body text. */
export const stars = (size = 14) =>
  Array.from({ length: 5 }, () => `<svg width="${size}" height="${size}" aria-hidden="true" focusable="false"><use href="#hi-star"/></svg>`).join('');

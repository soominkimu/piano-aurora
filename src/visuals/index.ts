import { aurora } from './aurora';
import { makeBars } from './bars';
import { bloom } from './bloom';
import { fireworks } from './fireworks';
import type { Painter } from './scene';
import { stars } from './stars';

export const STYLES: { name: string; make: () => Painter }[] = [
  { name: 'Aurora', make: () => aurora },
  { name: 'Bars', make: makeBars },
  { name: 'Starry night', make: () => stars },
  { name: 'Fireworks', make: () => fireworks },
  { name: 'Bloom', make: () => bloom },
];

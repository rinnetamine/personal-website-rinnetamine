import { type Motion } from '../variants';
import { Blob } from './Blob';
import { Forms } from './Forms';
import { GlassDie } from './GlassDie';
import { Orbit } from './Orbit';
import { type HeroProps } from './place';
import { Wire } from './Wire';
import { Worlds } from './Worlds';

const HEROES = { orbit: Orbit, glass: GlassDie, blob: Blob, forms: Forms, wire: Wire, worlds: Worlds } as const;

export function Hero({ motion, ...props }: HeroProps & { motion: Motion }) {
  const Component = HEROES[motion];
  return <Component {...props} />;
}

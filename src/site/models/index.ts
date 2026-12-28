import type { BuildingKind } from '../../sim/data';
import type { Model } from '../kit';
import { factory } from './factory';
import { intel } from './intel';
import { lab } from './lab';
import { marketing } from './marketing';
import { recreation } from './recreation';
import { sales } from './sales';
import { store } from './store';
import { training } from './training';

export const BUILDING_MODELS: Record<BuildingKind, (level: number, color: string) => Model> = { factory, lab, marketing, sales, recreation, store, training, intel };
export { grounds, vacant, works, type Place } from './grounds';
export { product } from './products';

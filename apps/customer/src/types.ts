import type { ModifierSelection } from '@demo/shared';
import type { MenuItem } from './menu';

export type CartLine = { key: string; item: MenuItem; quantity: number; selections: ModifierSelection[]; note: string };

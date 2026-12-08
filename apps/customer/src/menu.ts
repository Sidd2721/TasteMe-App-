import rawMenu from '../../../seed/menu.json';

export type Option = { id: string; name: string; price_delta_minor: number };
export type ModifierGroup = { id: string; name: string; min: number; max: number; required?: boolean; options: Option[] };
export type MenuItem = {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price_minor: number;
  source_image: string;
  image: string | null;
  tags: string[];
  available: boolean;
  modifier_groups: ModifierGroup[];
};

export const menu = rawMenu as typeof rawMenu & { items: MenuItem[] };
export const featuredIds = [
  'pavbhaji-classic-mumbai-pav-bhaji',
  'chaat-pani-puri-golgappa',
  'chinese-veg-hakka-noodles',
  'shake-mango-milkshake',
];

export function formatMoney(minor: number) {
  return new Intl.NumberFormat('en-AE', { style: 'currency', currency: menu.source.source_currency, minimumFractionDigits: 2 }).format(minor / 100);
}

export function categoryColor(categoryId: string) {
  const palette: Record<string, string> = {
    chaat: '#f28c0f', pavbhaji: '#d83437', paratha: '#e5a33d', pulav: '#7fa04a', chinese: '#e34a35',
    sandwich: '#7ed957', cream: '#c46a88', juice: '#f2a516', shake: '#7b1b4e', addon: '#336e8c',
  };
  return palette[categoryId] ?? '#7ed957';
}

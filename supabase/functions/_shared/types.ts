export type VatMode = 'inclusive' | 'exclusive';

export type ModifierSelection = {
  id: string;
  name: string;
  priceDeltaMinor: number;
};

export type PricedLine = {
  id: string;
  unitPriceMinor: number;
  quantity: number;
  modifiers?: ModifierSelection[];
};

export type PricingInput = {
  lines: PricedLine[];
  vatRateBasisPoints: number;
  vatMode: VatMode;
};

export type PricingResult = {
  subtotalMinor: number;
  vatMinor: number;
  totalMinor: number;
};

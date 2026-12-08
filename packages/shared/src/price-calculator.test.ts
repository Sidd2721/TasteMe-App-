import { describe, expect, it } from 'vitest';
import { calculatePrice, roundHalfUp } from './price-calculator';

describe('price calculator', () => {
  it('uses round-half-up for inclusive VAT at order level', () => {
    expect(roundHalfUp(5, 10)).toBe(1);
    expect(calculatePrice({
      lines: [{ id: 'a', unitPriceMinor: 10_050, quantity: 1 }],
      vatRateBasisPoints: 500,
      vatMode: 'inclusive',
    })).toEqual({ subtotalMinor: 10_050, vatMinor: 479, totalMinor: 10_050 });
  });

  it('adds exclusive VAT and modifier prices using integers only', () => {
    expect(calculatePrice({
      lines: [{ id: 'a', unitPriceMinor: 1_400, quantity: 3, modifiers: [{ id: 'large', name: '500 ml', priceDeltaMinor: 400 }] }],
      vatRateBasisPoints: 500,
      vatMode: 'exclusive',
    })).toEqual({ subtotalMinor: 5_400, vatMinor: 270, totalMinor: 5_670 });
  });
});

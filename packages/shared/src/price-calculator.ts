import type { PricingInput, PricingResult } from './types.ts';

/** Rounds a positive rational value using the required round-half-up rule. */
export function roundHalfUp(numerator: number, denominator: number): number {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new Error('Price calculation requires safe integer minor units.');
  }
  return Math.floor((numerator + Math.floor(denominator / 2)) / denominator);
}

export function calculatePrice({ lines, vatRateBasisPoints, vatMode }: PricingInput): PricingResult {
  if (!Number.isInteger(vatRateBasisPoints) || vatRateBasisPoints < 0) {
    throw new Error('VAT rate must be a non-negative integer in basis points.');
  }

  const subtotalMinor = lines.reduce((sum, line) => {
    if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new Error('Quantity must be a positive integer.');
    const modifiersMinor = (line.modifiers ?? []).reduce((modifierSum, modifier) => {
      if (!Number.isSafeInteger(modifier.priceDeltaMinor)) throw new Error('Modifier price must be an integer.');
      return modifierSum + modifier.priceDeltaMinor;
    }, 0);
    if (!Number.isSafeInteger(line.unitPriceMinor)) throw new Error('Item price must be an integer.');
    return sum + (line.unitPriceMinor + modifiersMinor) * line.quantity;
  }, 0);

  const vatMinor = vatMode === 'inclusive'
    ? roundHalfUp(subtotalMinor * vatRateBasisPoints, 10_000 + vatRateBasisPoints)
    : roundHalfUp(subtotalMinor * vatRateBasisPoints, 10_000);
  const totalMinor = vatMode === 'inclusive' ? subtotalMinor : subtotalMinor + vatMinor;

  return { subtotalMinor, vatMinor, totalMinor };
}

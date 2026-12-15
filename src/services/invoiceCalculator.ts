import Decimal from 'decimal.js';

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export type TaxMode = 'IGST' | 'CGST_SGST';

export interface CalculatedLineAmounts {
  quantity: Decimal;
  unitRate: Decimal;
  gstRate: Decimal;
  taxableAmount: Decimal;
  igstAmount: Decimal;
  cgstAmount: Decimal;
  sgstAmount: Decimal;
}

export function taxModeForState(sellerStateCode: string, placeOfSupplyStateCode: string): TaxMode {
  return sellerStateCode === placeOfSupplyStateCode ? 'CGST_SGST' : 'IGST';
}

export function calculateLineAmounts(
  quantityValue: string,
  unitRateValue: string,
  gstRateValue: string,
  taxMode: TaxMode,
): CalculatedLineAmounts {
  const quantity = new Decimal(quantityValue);
  const unitRate = new Decimal(unitRateValue);
  const gstRate = new Decimal(gstRateValue);
  if (!quantity.isFinite() || quantity.lte(0)) {
    throw new Error('Quantity must be a positive decimal.');
  }
  if (!unitRate.isFinite() || unitRate.isNegative()) {
    throw new Error('Unit rate must be a non-negative decimal.');
  }
  if (!gstRate.isFinite() || gstRate.isNegative() || gstRate.gt(100)) {
    throw new Error('GST rate must be between 0 and 100.');
  }

  const taxableAmount = quantity.mul(unitRate).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const igstAmount =
    taxMode === 'IGST'
      ? taxableAmount.mul(gstRate).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : new Decimal(0);
  const cgstAmount =
    taxMode === 'CGST_SGST'
      ? taxableAmount.mul(gstRate).div(2).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : new Decimal(0);
  const sgstAmount =
    taxMode === 'CGST_SGST'
      ? taxableAmount.mul(gstRate).div(2).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : new Decimal(0);

  return { quantity, unitRate, gstRate, taxableAmount, igstAmount, cgstAmount, sgstAmount };
}

export function calculateInvoiceTotals(lines: CalculatedLineAmounts[]) {
  const taxableAmount = lines.reduce(
    (total, line) => total.plus(line.taxableAmount),
    new Decimal(0),
  );
  const igstAmount = lines.reduce((total, line) => total.plus(line.igstAmount), new Decimal(0));
  const cgstAmount = lines.reduce((total, line) => total.plus(line.cgstAmount), new Decimal(0));
  const sgstAmount = lines.reduce((total, line) => total.plus(line.sgstAmount), new Decimal(0));
  const unroundedTotal = taxableAmount.plus(igstAmount).plus(cgstAmount).plus(sgstAmount);
  const totalAmount = unroundedTotal.toDecimalPlaces(0, Decimal.ROUND_HALF_UP);

  return {
    taxableAmount,
    igstAmount,
    cgstAmount,
    sgstAmount,
    totalAmount,
    roundedOff: totalAmount.minus(unroundedTotal),
  };
}

import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import {
  calculateInvoiceTotals,
  calculateLineAmounts,
  taxModeForState,
} from './invoiceCalculator';
import {
  isGstRate,
  isNonNegativeDecimal,
  isPositiveDecimal,
} from '../utils/decimalValidation';

test('same-state sales use CGST and SGST; interstate sales use IGST', () => {
  assert.equal(taxModeForState('08', '08'), 'CGST_SGST');
  assert.equal(taxModeForState('08', '07'), 'IGST');
});

test('rounds each line to paise and the invoice total to a rupee', () => {
  const line = calculateLineAmounts('1.5', '10.01', '18', 'CGST_SGST');
  const totals = calculateInvoiceTotals([line]);

  assert.equal(line.taxableAmount.toFixed(2), '15.02');
  assert.equal(line.cgstAmount.toFixed(2), '1.35');
  assert.equal(line.sgstAmount.toFixed(2), '1.35');
  assert.equal(totals.totalAmount.toFixed(0), '18');
  assert.equal(totals.roundedOff.toFixed(2), '0.28');
});

test('calculates interstate GST from the stored line taxable amount', () => {
  const line = calculateLineAmounts('1', '6000', '18', 'IGST');

  assert.equal(line.igstAmount.toFixed(2), '1080.00');
  assert.equal(line.cgstAmount.toFixed(2), '0.00');
  assert.equal(line.sgstAmount.toFixed(2), '0.00');
});

test('validates decimal amounts and GST rates at their bounds', () => {
  const decimal128 = (value: string) =>
    mongoose.Types.Decimal128.fromString(value);

  assert.equal(isPositiveDecimal(decimal128('0.0001')), true);
  assert.equal(isPositiveDecimal(decimal128('0')), false);
  assert.equal(isNonNegativeDecimal(decimal128('-0.01')), false);
  assert.equal(isGstRate(decimal128('100')), true);
  assert.equal(isGstRate(decimal128('100.01')), false);
  assert.equal(isGstRate(decimal128('NaN')), false);
});

import Decimal from 'decimal.js';
import mongoose from 'mongoose';

function decimal(value: mongoose.Types.Decimal128): Decimal {
  return new Decimal(value.toString());
}

export function isPositiveDecimal(value: mongoose.Types.Decimal128): boolean {
  const parsed = decimal(value);
  return parsed.isFinite() && parsed.gt(0);
}

export function isNonNegativeDecimal(value: mongoose.Types.Decimal128): boolean {
  const parsed = decimal(value);
  return parsed.isFinite() && parsed.gte(0);
}

export function isGstRate(value: mongoose.Types.Decimal128): boolean {
  const parsed = decimal(value);
  return parsed.isFinite() && parsed.gte(0) && parsed.lte(100);
}

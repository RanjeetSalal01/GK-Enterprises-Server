import Decimal from 'decimal.js';
function decimal(value) {
    return new Decimal(value.toString());
}
export function isPositiveDecimal(value) {
    const parsed = decimal(value);
    return parsed.isFinite() && parsed.gt(0);
}
export function isNonNegativeDecimal(value) {
    const parsed = decimal(value);
    return parsed.isFinite() && parsed.gte(0);
}
export function isGstRate(value) {
    const parsed = decimal(value);
    return parsed.isFinite() && parsed.gte(0) && parsed.lte(100);
}

"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.taxModeForState = taxModeForState;
exports.calculateLineAmounts = calculateLineAmounts;
exports.calculateInvoiceTotals = calculateInvoiceTotals;
const decimal_js_1 = __importDefault(require("decimal.js"));
decimal_js_1.default.set({ precision: 40, rounding: decimal_js_1.default.ROUND_HALF_UP });
function taxModeForState(sellerStateCode, placeOfSupplyStateCode) {
    return sellerStateCode === placeOfSupplyStateCode ? 'CGST_SGST' : 'IGST';
}
function calculateLineAmounts(quantityValue, unitRateValue, gstRateValue, taxMode) {
    const quantity = new decimal_js_1.default(quantityValue);
    const unitRate = new decimal_js_1.default(unitRateValue);
    const gstRate = new decimal_js_1.default(gstRateValue);
    if (!quantity.isFinite() || quantity.lte(0)) {
        throw new Error('Quantity must be a positive decimal.');
    }
    if (!unitRate.isFinite() || unitRate.isNegative()) {
        throw new Error('Unit rate must be a non-negative decimal.');
    }
    if (!gstRate.isFinite() || gstRate.isNegative() || gstRate.gt(100)) {
        throw new Error('GST rate must be between 0 and 100.');
    }
    const taxableAmount = quantity.mul(unitRate).toDecimalPlaces(2, decimal_js_1.default.ROUND_HALF_UP);
    const igstAmount = taxMode === 'IGST'
        ? taxableAmount.mul(gstRate).div(100).toDecimalPlaces(2, decimal_js_1.default.ROUND_HALF_UP)
        : new decimal_js_1.default(0);
    const cgstAmount = taxMode === 'CGST_SGST'
        ? taxableAmount.mul(gstRate).div(2).div(100).toDecimalPlaces(2, decimal_js_1.default.ROUND_HALF_UP)
        : new decimal_js_1.default(0);
    const sgstAmount = taxMode === 'CGST_SGST'
        ? taxableAmount.mul(gstRate).div(2).div(100).toDecimalPlaces(2, decimal_js_1.default.ROUND_HALF_UP)
        : new decimal_js_1.default(0);
    return { quantity, unitRate, gstRate, taxableAmount, igstAmount, cgstAmount, sgstAmount };
}
function calculateInvoiceTotals(lines) {
    const taxableAmount = lines.reduce((total, line) => total.plus(line.taxableAmount), new decimal_js_1.default(0));
    const igstAmount = lines.reduce((total, line) => total.plus(line.igstAmount), new decimal_js_1.default(0));
    const cgstAmount = lines.reduce((total, line) => total.plus(line.cgstAmount), new decimal_js_1.default(0));
    const sgstAmount = lines.reduce((total, line) => total.plus(line.sgstAmount), new decimal_js_1.default(0));
    const unroundedTotal = taxableAmount.plus(igstAmount).plus(cgstAmount).plus(sgstAmount);
    const totalAmount = unroundedTotal.toDecimalPlaces(0, decimal_js_1.default.ROUND_HALF_UP);
    return {
        taxableAmount,
        igstAmount,
        cgstAmount,
        sgstAmount,
        totalAmount,
        roundedOff: totalAmount.minus(unroundedTotal),
    };
}

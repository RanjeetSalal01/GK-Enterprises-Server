"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const mongoose_1 = __importDefault(require("mongoose"));
const invoiceCalculator_1 = require("./invoiceCalculator");
const decimalValidation_1 = require("../utils/decimalValidation");
(0, node_test_1.default)('same-state sales use CGST and SGST; interstate sales use IGST', () => {
    strict_1.default.equal((0, invoiceCalculator_1.taxModeForState)('08', '08'), 'CGST_SGST');
    strict_1.default.equal((0, invoiceCalculator_1.taxModeForState)('08', '07'), 'IGST');
});
(0, node_test_1.default)('rounds each line to paise and the invoice total to a rupee', () => {
    const line = (0, invoiceCalculator_1.calculateLineAmounts)('1.5', '10.01', '18', 'CGST_SGST');
    const totals = (0, invoiceCalculator_1.calculateInvoiceTotals)([line]);
    strict_1.default.equal(line.taxableAmount.toFixed(2), '15.02');
    strict_1.default.equal(line.cgstAmount.toFixed(2), '1.35');
    strict_1.default.equal(line.sgstAmount.toFixed(2), '1.35');
    strict_1.default.equal(totals.totalAmount.toFixed(0), '18');
    strict_1.default.equal(totals.roundedOff.toFixed(2), '0.28');
});
(0, node_test_1.default)('calculates interstate GST from the stored line taxable amount', () => {
    const line = (0, invoiceCalculator_1.calculateLineAmounts)('1', '6000', '18', 'IGST');
    strict_1.default.equal(line.igstAmount.toFixed(2), '1080.00');
    strict_1.default.equal(line.cgstAmount.toFixed(2), '0.00');
    strict_1.default.equal(line.sgstAmount.toFixed(2), '0.00');
});
(0, node_test_1.default)('validates decimal amounts and GST rates at their bounds', () => {
    const decimal128 = (value) => mongoose_1.default.Types.Decimal128.fromString(value);
    strict_1.default.equal((0, decimalValidation_1.isPositiveDecimal)(decimal128('0.0001')), true);
    strict_1.default.equal((0, decimalValidation_1.isPositiveDecimal)(decimal128('0')), false);
    strict_1.default.equal((0, decimalValidation_1.isNonNegativeDecimal)(decimal128('-0.01')), false);
    strict_1.default.equal((0, decimalValidation_1.isGstRate)(decimal128('100')), true);
    strict_1.default.equal((0, decimalValidation_1.isGstRate)(decimal128('100.01')), false);
    strict_1.default.equal((0, decimalValidation_1.isGstRate)(decimal128('NaN')), false);
});

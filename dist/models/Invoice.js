var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { index, modelOptions, prop } from "@typegoose/typegoose";
import mongoose from "mongoose";
import { Customer } from "./Customer.js";
import { Product } from "./Product.js";
class ProductInfo {
    product;
    quantity;
    rate;
    unit;
    gst;
}
__decorate([
    prop({
        type: () => mongoose.Schema.Types.ObjectId,
        ref: () => Product,
        required: true,
    }),
    __metadata("design:type", Object)
], ProductInfo.prototype, "product", void 0);
__decorate([
    prop({ type: () => Number, required: true, min: 0.001 }),
    __metadata("design:type", Number)
], ProductInfo.prototype, "quantity", void 0);
__decorate([
    prop({ type: () => Number, required: true, min: 0 }),
    __metadata("design:type", Number)
], ProductInfo.prototype, "rate", void 0);
__decorate([
    prop({ type: () => String, required: true, trim: true }),
    __metadata("design:type", String)
], ProductInfo.prototype, "unit", void 0);
__decorate([
    prop({ type: () => String, required: true, trim: true }),
    __metadata("design:type", String)
], ProductInfo.prototype, "gst", void 0);
let Invoice = class Invoice {
    customer;
    invoiceNumber;
    invoiceDate;
    buyerOrderNo;
    buyerOrderDate;
    eWayBillNo;
    transporter;
    destination;
    lrNo;
    productInfo;
    notes;
    taxMode;
    status;
    cancelledAt;
    courierCharges;
    taxableAmount;
    igstAmount;
    cgstAmount;
    sgstAmount;
    roundedOff;
    totalAmount;
    amountInWords;
    pdfFileId;
    pdfVersion;
    pdfFileVersion;
    idempotencyKey;
    requestHash;
};
__decorate([
    prop({
        type: () => mongoose.Schema.Types.ObjectId,
        ref: () => Customer,
        required: true,
    }),
    __metadata("design:type", Object)
], Invoice.prototype, "customer", void 0);
__decorate([
    prop({ type: () => String, required: true, trim: true }),
    __metadata("design:type", String)
], Invoice.prototype, "invoiceNumber", void 0);
__decorate([
    prop({ type: () => Date, required: true }),
    __metadata("design:type", Date)
], Invoice.prototype, "invoiceDate", void 0);
__decorate([
    prop({ type: () => String }),
    __metadata("design:type", String)
], Invoice.prototype, "buyerOrderNo", void 0);
__decorate([
    prop({ type: () => Date }),
    __metadata("design:type", Date)
], Invoice.prototype, "buyerOrderDate", void 0);
__decorate([
    prop({ type: () => String, trim: true }),
    __metadata("design:type", String)
], Invoice.prototype, "eWayBillNo", void 0);
__decorate([
    prop({ type: () => String, trim: true }),
    __metadata("design:type", String)
], Invoice.prototype, "transporter", void 0);
__decorate([
    prop({ type: () => String, trim: true }),
    __metadata("design:type", String)
], Invoice.prototype, "destination", void 0);
__decorate([
    prop({ type: () => String, trim: true }),
    __metadata("design:type", String)
], Invoice.prototype, "lrNo", void 0);
__decorate([
    prop({ type: () => [ProductInfo], required: true }),
    __metadata("design:type", Array)
], Invoice.prototype, "productInfo", void 0);
__decorate([
    prop({ type: () => [String], default: [] }),
    __metadata("design:type", Array)
], Invoice.prototype, "notes", void 0);
__decorate([
    prop({ type: () => String, required: true, enum: ["IGST", "CGST_SGST"] }),
    __metadata("design:type", String)
], Invoice.prototype, "taxMode", void 0);
__decorate([
    prop({ type: () => String, enum: ["ISSUED", "CANCELLED"], default: "ISSUED" }),
    __metadata("design:type", String)
], Invoice.prototype, "status", void 0);
__decorate([
    prop({ type: () => Date }),
    __metadata("design:type", Date)
], Invoice.prototype, "cancelledAt", void 0);
__decorate([
    prop({ type: () => Number, default: 0 }),
    __metadata("design:type", Number)
], Invoice.prototype, "courierCharges", void 0);
__decorate([
    prop({ type: () => Number, required: true }),
    __metadata("design:type", Number)
], Invoice.prototype, "taxableAmount", void 0);
__decorate([
    prop({ type: () => Number, default: 0 }),
    __metadata("design:type", Number)
], Invoice.prototype, "igstAmount", void 0);
__decorate([
    prop({ type: () => Number, default: 0 }),
    __metadata("design:type", Number)
], Invoice.prototype, "cgstAmount", void 0);
__decorate([
    prop({ type: () => Number, default: 0 }),
    __metadata("design:type", Number)
], Invoice.prototype, "sgstAmount", void 0);
__decorate([
    prop({ type: () => Number, default: 0 }),
    __metadata("design:type", Number)
], Invoice.prototype, "roundedOff", void 0);
__decorate([
    prop({ type: () => Number, required: true }),
    __metadata("design:type", Number)
], Invoice.prototype, "totalAmount", void 0);
__decorate([
    prop({ type: () => String }),
    __metadata("design:type", String)
], Invoice.prototype, "amountInWords", void 0);
__decorate([
    prop({ type: () => mongoose.Schema.Types.ObjectId }),
    __metadata("design:type", mongoose.Types.ObjectId)
], Invoice.prototype, "pdfFileId", void 0);
__decorate([
    prop({ type: () => Number, default: 0 }),
    __metadata("design:type", Number)
], Invoice.prototype, "pdfVersion", void 0);
__decorate([
    prop({ type: () => Number }),
    __metadata("design:type", Number)
], Invoice.prototype, "pdfFileVersion", void 0);
__decorate([
    prop({ type: () => String, trim: true }),
    __metadata("design:type", String)
], Invoice.prototype, "idempotencyKey", void 0);
__decorate([
    prop({ type: () => String, trim: true }),
    __metadata("design:type", String)
], Invoice.prototype, "requestHash", void 0);
Invoice = __decorate([
    modelOptions({
        schemaOptions: { timestamps: true },
    }),
    index({ invoiceNumber: 1 }, { unique: true }),
    index({ idempotencyKey: 1 }, { unique: true, sparse: true })
], Invoice);
export { Invoice };

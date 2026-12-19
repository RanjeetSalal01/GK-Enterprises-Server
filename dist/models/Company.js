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
class InvoiceSettings {
    prefix;
    financialYear;
    invoiceNumber;
    padding;
}
__decorate([
    prop({ type: String, trim: true, default: "INV", maxlength: 10 }),
    __metadata("design:type", String)
], InvoiceSettings.prototype, "prefix", void 0);
__decorate([
    prop({ type: String, trim: true, maxlength: 10 }),
    __metadata("design:type", String)
], InvoiceSettings.prototype, "financialYear", void 0);
__decorate([
    prop({ type: Number, default: 1, min: 1 }),
    __metadata("design:type", Number)
], InvoiceSettings.prototype, "invoiceNumber", void 0);
__decorate([
    prop({ type: Number, default: 3, min: 1, max: 5 }),
    __metadata("design:type", Number)
], InvoiceSettings.prototype, "padding", void 0);
let Company = class Company {
    singletonKey;
    name;
    businessDescription;
    address;
    gstin;
    pan;
    stateCode;
    city;
    bankName;
    accountNumber;
    branch;
    ifsc;
    standardNotes;
    invoiceSettings;
};
__decorate([
    prop({ type: String, required: true, default: "primary", enum: ["primary"] }),
    __metadata("design:type", String)
], Company.prototype, "singletonKey", void 0);
__decorate([
    prop({ type: String, trim: true }),
    __metadata("design:type", String)
], Company.prototype, "name", void 0);
__decorate([
    prop({ type: String, trim: true }),
    __metadata("design:type", String)
], Company.prototype, "businessDescription", void 0);
__decorate([
    prop({ type: String, trim: true }),
    __metadata("design:type", String)
], Company.prototype, "address", void 0);
__decorate([
    prop({
        type: String,
        trim: true,
        uppercase: true,
    }),
    __metadata("design:type", String)
], Company.prototype, "gstin", void 0);
__decorate([
    prop({
        type: String,
        trim: true,
        uppercase: true,
    }),
    __metadata("design:type", String)
], Company.prototype, "pan", void 0);
__decorate([
    prop({ type: String, default: "08" }),
    __metadata("design:type", String)
], Company.prototype, "stateCode", void 0);
__decorate([
    prop({ type: String, trim: true }),
    __metadata("design:type", String)
], Company.prototype, "city", void 0);
__decorate([
    prop({ type: String, trim: true, maxlength: 100 }),
    __metadata("design:type", String)
], Company.prototype, "bankName", void 0);
__decorate([
    prop({ type: String, trim: true, maxlength: 34 }),
    __metadata("design:type", String)
], Company.prototype, "accountNumber", void 0);
__decorate([
    prop({ type: String, trim: true, maxlength: 100 }),
    __metadata("design:type", String)
], Company.prototype, "branch", void 0);
__decorate([
    prop({
        type: String,
        trim: true,
        uppercase: true,
    }),
    __metadata("design:type", String)
], Company.prototype, "ifsc", void 0);
__decorate([
    prop({ type: () => [String], default: [] }),
    __metadata("design:type", Array)
], Company.prototype, "standardNotes", void 0);
__decorate([
    prop({ type: () => InvoiceSettings, _id: false, default: () => ({}) }),
    __metadata("design:type", InvoiceSettings)
], Company.prototype, "invoiceSettings", void 0);
Company = __decorate([
    modelOptions({ schemaOptions: { timestamps: true } }),
    index({ singletonKey: 1 }, { unique: true })
], Company);
export { Company };

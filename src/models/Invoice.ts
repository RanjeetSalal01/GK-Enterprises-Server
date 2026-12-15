import { index, modelOptions, prop, Ref } from '@typegoose/typegoose';
import mongoose from 'mongoose';
import { BankAccount } from './BankAccount';
import { Customer } from './Customer';
import { Product } from './Product';
import {
  isGstRate,
  isNonNegativeDecimal,
  isPositiveDecimal,
} from '../utils/decimalValidation';

const decimal128Type = () => mongoose.Schema.Types.Decimal128;

@modelOptions({ schemaOptions: { _id: false } })
export class InvoicePartySnapshot {
  @prop({ required: true, trim: true })
  public name!: string;

  @prop({ trim: true })
  public businessDescription?: string;

  @prop({ trim: true })
  public address?: string;

  @prop({ trim: true, uppercase: true })
  public gstin?: string;

  @prop({ trim: true, uppercase: true })
  public pan?: string;
}

@modelOptions({ schemaOptions: { _id: false } })
export class InvoiceBankSnapshot {
  @prop({ trim: true })
  public name?: string;

  @prop({ trim: true })
  public bankName?: string;

  @prop({ trim: true })
  public accountNumber?: string;

  @prop({ trim: true })
  public branchName?: string;

  @prop({ trim: true, uppercase: true })
  public ifscCode?: string;
}

@modelOptions({ schemaOptions: { _id: false } })
export class InvoiceLine {
  @prop({ ref: () => Product, required: true })
  public product!: Ref<Product>;

  @prop({ required: true, trim: true })
  public description!: string;

  @prop({ trim: true })
  public hsnSac?: string;

  @prop({ trim: true })
  public partNumber?: string;

  @prop({ trim: true })
  public unit?: string;

  @prop({
    required: true,
    type: decimal128Type,
    validate: { validator: isPositiveDecimal, message: 'Quantity must be greater than zero.' },
  })
  public quantity!: mongoose.Types.Decimal128;

  @prop({
    required: true,
    type: decimal128Type,
    validate: { validator: isNonNegativeDecimal, message: 'Unit rate must be non-negative.' },
  })
  public unitRate!: mongoose.Types.Decimal128;

  @prop({
    required: true,
    type: decimal128Type,
    validate: {
      validator: isNonNegativeDecimal,
      message: 'Taxable amount must be non-negative.',
    },
  })
  public taxableAmount!: mongoose.Types.Decimal128;

  @prop({
    required: true,
    type: decimal128Type,
    validate: { validator: isGstRate, message: 'GST rate must be between 0 and 100.' },
  })
  public gstRate!: mongoose.Types.Decimal128;

  @prop({
    required: true,
    type: decimal128Type,
    validate: { validator: isNonNegativeDecimal, message: 'IGST amount must be non-negative.' },
  })
  public igstAmount!: mongoose.Types.Decimal128;

  @prop({
    required: true,
    type: decimal128Type,
    validate: { validator: isNonNegativeDecimal, message: 'CGST amount must be non-negative.' },
  })
  public cgstAmount!: mongoose.Types.Decimal128;

  @prop({
    required: true,
    type: decimal128Type,
    validate: { validator: isNonNegativeDecimal, message: 'SGST amount must be non-negative.' },
  })
  public sgstAmount!: mongoose.Types.Decimal128;
}

export class InvoicePdf {
  @prop({ type: () => mongoose.Schema.Types.ObjectId })
  public fileId?: mongoose.Types.ObjectId;

  @prop({ required: true, trim: true })
  public fileName!: string;

  @prop({ required: true, trim: true })
  public contentType!: string;

  @prop()
  public generatedAt?: Date;

  @prop({ trim: true })
  public templateVersion?: string;

  @prop({ trim: true })
  public checksum?: string;

  @prop({ enum: ['pending', 'ready', 'missing', 'failed'], default: 'pending' })
  public status!: 'pending' | 'ready' | 'missing' | 'failed';
}

@modelOptions({ schemaOptions: { timestamps: true } })
@index({ invoiceNumber: 1 }, { unique: true })
@index({ idempotencyKey: 1 }, { unique: true, sparse: true })
export class Invoice {
  @prop({ ref: () => Customer, required: true })
  public customer!: Ref<Customer>;

  @prop({ ref: () => BankAccount })
  public bankAccount?: Ref<BankAccount>;

  @prop({ required: true, trim: true })
  public invoiceNumber!: string;

  @prop({ enum: ['issued', 'cancelled'], required: true, default: 'issued' })
  public status!: 'issued' | 'cancelled';

  @prop({ trim: true, maxlength: 128 })
  public idempotencyKey?: string;

  @prop({ trim: true, match: /^[a-f0-9]{64}$/ })
  public requestHash?: string;

  @prop({ ref: () => Invoice })
  public revisedFrom?: Ref<Invoice>;

  @prop({ type: () => Number, min: 1, default: 1 })
  public revisionNumber!: number;

  @prop()
  public cancelledAt?: Date;

  @prop({ trim: true, maxlength: 500 })
  public cancellationReason?: string;

  @prop({ type: () => String, trim: true, match: /^\d{2}$/ })
  public placeOfSupplyStateCode?: string;

  @prop()
  public invoiceDate?: Date;

  @prop({ _id: false, type: () => InvoicePartySnapshot })
  public sellerSnapshot?: InvoicePartySnapshot;

  @prop({ _id: false, type: () => InvoicePartySnapshot })
  public customerSnapshot?: InvoicePartySnapshot;

  @prop({ _id: false, type: () => InvoiceBankSnapshot })
  public bankSnapshot?: InvoiceBankSnapshot;

  @prop({ trim: true })
  public buyerOrderNo?: string;

  @prop()
  public buyerOrderDate?: Date;

  @prop({ trim: true })
  public eWayBillNo?: string;

  @prop({ trim: true })
  public transporter?: string;

  @prop({ trim: true })
  public buyerName?: string;

  @prop({ trim: true })
  public destination?: string;

  @prop({ trim: true })
  public lrNo?: string;

  @prop({ trim: true })
  public subject?: string;

  @prop({ type: () => [String], default: [] })
  public notes!: string[];

  @prop({ trim: true })
  public amountInWords?: string;

  @prop({ type: () => [InvoiceLine], required: true })
  public lines!: InvoiceLine[];

  @prop({ required: true, enum: ['IGST', 'CGST_SGST'] })
  public taxMode!: 'IGST' | 'CGST_SGST';

  @prop({
    required: true,
    type: decimal128Type,
    validate: {
      validator: isNonNegativeDecimal,
      message: 'Taxable amount must be non-negative.',
    },
  })
  public taxableAmount!: mongoose.Types.Decimal128;

  @prop({
    required: true,
    type: decimal128Type,
    validate: { validator: isNonNegativeDecimal, message: 'IGST amount must be non-negative.' },
  })
  public igstAmount!: mongoose.Types.Decimal128;

  @prop({
    required: true,
    type: decimal128Type,
    validate: { validator: isNonNegativeDecimal, message: 'CGST amount must be non-negative.' },
  })
  public cgstAmount!: mongoose.Types.Decimal128;

  @prop({
    required: true,
    type: decimal128Type,
    validate: { validator: isNonNegativeDecimal, message: 'SGST amount must be non-negative.' },
  })
  public sgstAmount!: mongoose.Types.Decimal128;

  @prop({
    required: true,
    type: decimal128Type,
    validate: { validator: isNonNegativeDecimal, message: 'Total amount must be non-negative.' },
  })
  public totalAmount!: mongoose.Types.Decimal128;

  @prop({ type: decimal128Type })
  public roundedOff?: mongoose.Types.Decimal128;

  @prop({ _id: false, type: () => InvoicePdf })
  public pdf?: InvoicePdf;
}

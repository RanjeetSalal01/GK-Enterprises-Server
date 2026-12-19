import { index, modelOptions, prop, Ref } from "@typegoose/typegoose";
import mongoose from "mongoose";

import { Customer } from "./Customer.ts";
import { Product } from "./Product.ts";

class ProductInfo {
  @prop({
    type: () => mongoose.Schema.Types.ObjectId,
    ref: () => Product,
    required: true,
  })
  public product!: Ref<Product>;

  @prop({ type: () => Number, required: true, min: 0.001 })
  public quantity!: number;

  @prop({ type: () => Number, required: true, min: 0 })
  public rate!: number;

  @prop({ type: () => String, required: true, trim: true })
  public unit!: string;

  @prop({ type: () => String, required: true, trim: true })
  public gst!: string;
}

@modelOptions({
  schemaOptions: { timestamps: true },
})
@index({ invoiceNumber: 1 }, { unique: true })
@index({ idempotencyKey: 1 }, { unique: true, sparse: true })
export class Invoice {
  @prop({
    type: () => mongoose.Schema.Types.ObjectId,
    ref: () => Customer,
    required: true,
  })
  public customer!: Ref<Customer>;

  @prop({ type: () => String, required: true, trim: true })
  public invoiceNumber!: string;

  @prop({ type: () => Date, required: true })
  public invoiceDate!: Date;

  @prop({ type: () => String })
  public buyerOrderNo?: string;

  @prop({ type: () => Date })
  public buyerOrderDate?: Date;

  @prop({ type: () => String, trim: true })
  public eWayBillNo?: string;

  @prop({ type: () => String, trim: true })
  public transporter?: string;

  @prop({ type: () => String, trim: true })
  public destination?: string;

  @prop({ type: () => String, trim: true })
  public lrNo?: string;

  @prop({ type: () => [ProductInfo], required: true })
  public productInfo!: ProductInfo[];

  @prop({ type: () => [String], default: [] })
  public notes!: string[];

  @prop({ type: () => String, required: true, enum: ["IGST", "CGST_SGST"] })
  public taxMode!: "IGST" | "CGST_SGST";

  @prop({ type: () => String, enum: ["ISSUED", "CANCELLED"], default: "ISSUED" })
  public status!: "ISSUED" | "CANCELLED";

  @prop({ type: () => Date })
  public cancelledAt?: Date;

  @prop({ type: () => Number, default: 0 })
  public courierCharges!: number;

  @prop({ type: () => Number, required: true })
  public taxableAmount!: number;

  @prop({ type: () => Number, default: 0 })
  public igstAmount!: number;

  @prop({ type: () => Number, default: 0 })
  public cgstAmount!: number;

  @prop({ type: () => Number, default: 0 })
  public sgstAmount!: number;

  @prop({ type: () => Number, default: 0 })
  public roundedOff!: number;

  @prop({ type: () => Number, required: true })
  public totalAmount!: number;

  @prop({ type: () => String })
  public amountInWords?: string;

  @prop({ type: () => mongoose.Schema.Types.ObjectId })
  public pdfFileId?: mongoose.Types.ObjectId;

  @prop({ type: () => Number, default: 0 })
  public pdfVersion!: number;

  @prop({ type: () => Number })
  public pdfFileVersion?: number;

  @prop({ type: () => String, trim: true })
  public idempotencyKey?: string;

  @prop({ type: () => String, trim: true })
  public requestHash?: string;
}

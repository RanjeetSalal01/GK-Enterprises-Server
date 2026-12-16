import { index, modelOptions, prop, Ref } from "@typegoose/typegoose";
import mongoose from "mongoose";
import { Customer } from "./Customer.ts";
import { Product } from "./Product.ts";

class ProductInfo {
  @prop({ ref: () => Product, required: true })
  public product!: Ref<Product>;

  @prop({ required: true })
  public quantity!: number;

  @prop({ required: true })
  public rate!: number;

  @prop({ required: true })
  public unit!: string;

  @prop({ required: true, trim: true })
  public gst!: string;
}

@modelOptions({
  schemaOptions: {
    timestamps: true,
  },
})
@index({ invoiceNumber: 1 }, { unique: true })
export class Invoice {
  @prop({ ref: () => Customer, required: true })
  public customer!: Ref<Customer>;

  @prop({ required: true, trim: true })
  public invoiceNumber!: string;

  @prop()
  public invoiceDate?: Date;

  @prop({ trim: true })
  public buyerOrderNo?: string;

  @prop()
  public buyerOrderDate?: Date;

  @prop({ trim: true })
  public eWayBillNo?: string;

  @prop({ trim: true })
  public transporter?: string;

  @prop({ trim: true })
  public destination?: string;

  @prop({ trim: true })
  public lrNo?: string;

  @prop({ type: () => [ProductInfo], required: true })
  public productInfo!: ProductInfo[];

  @prop({ type: () => [String], default: [] })
  public notes!: string[];

  @prop({
    required: true,
    enum: ["IGST", "CGST_SGST"],
  })
  public taxMode!: "IGST" | "CGST_SGST";

  @prop({ default: 0 })
  public courierCharges?: number;

  @prop({ required: true })
  public taxableAmount!: number;

  @prop({ default: 0 })
  public igstAmount?: number;

  @prop({ default: 0 })
  public cgstAmount?: number;

  @prop({ default: 0 })
  public sgstAmount?: number;

  @prop({ default: 0 })
  public roundedOff?: number;

  @prop({ required: true })
  public totalAmount!: number;

  @prop({ trim: true })
  public amountInWords?: string;

  @prop({ type: () => mongoose.Schema.Types.ObjectId })
  public pdfFileId?: mongoose.Types.ObjectId;
}

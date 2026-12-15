import { index, modelOptions, prop } from "@typegoose/typegoose";

class InvoiceSettings {
  @prop({ type: String, trim: true, default: "INV", maxlength: 10 })
  public prefix?: string;

  @prop({ type: String, trim: true, maxlength: 10 })
  public financialYear?: string;

  @prop({ type: Number, default: 1, min: 1 })
  public invoiceNumber?: number;

  @prop({ type: Number, default: 3, min: 1, max: 5 })
  public padding?: number;
}

@modelOptions({ schemaOptions: { timestamps: true } })
@index({ singletonKey: 1 }, { unique: true })
export class Company {
  @prop({ type: String, required: true, default: "primary", enum: ["primary"] })
  public singletonKey!: "primary";

  @prop({ type: String, trim: true })
  public name?: string;

  @prop({ type: String, trim: true })
  public businessDescription?: string;

  @prop({ type: String, trim: true })
  public address?: string;

  @prop({
    type: String,
    trim: true,
    uppercase: true,
  })
  public gstin?: string;

  @prop({
    type: String,
    trim: true,
    uppercase: true,
  })
  public pan?: string;

  @prop({ type: String, default: "08" })
  public stateCode?: string;

  @prop({ type: String, trim: true })
  public city?: string;

  @prop({ type: String, trim: true, maxlength: 100 })
  public bankName?: string;

  @prop({ type: String, trim: true, maxlength: 34 })
  public accountNumber?: string;

  @prop({ type: String, trim: true, maxlength: 100 })
  public branch?: string;

  @prop({
    type: String,
    trim: true,
    uppercase: true,
  })
  public ifsc?: string;

  @prop({ type: () => [String], default: [] })
  public standardNotes!: string[];

  @prop({ type: () => InvoiceSettings, _id: false, default: () => ({}) })
  public invoiceSettings?: InvoiceSettings;
}

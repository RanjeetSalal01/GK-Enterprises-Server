import { modelOptions, prop } from "@typegoose/typegoose";

@modelOptions({ schemaOptions: { timestamps: true } })
export class Customer {
  @prop({ type: String, required: true, trim: true })
  public name!: string;

  @prop({ type: String, trim: true })
  public phone?: string;

  @prop({ type: String, trim: true, lowercase: true })
  public email?: string;

  @prop({ type: String, trim: true, uppercase: true })
  public gstin?: string;

  @prop({ type: String, trim: true, uppercase: true })
  public pan?: string;

  @prop({ type: String, trim: true })
  public address?: string;

  @prop({ type: String, trim: true })
  public state?: string;

  @prop({ type: String, trim: true })
  public contactPerson?: string;
}

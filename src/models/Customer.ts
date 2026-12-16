import { modelOptions, prop } from "@typegoose/typegoose";

@modelOptions({ schemaOptions: { timestamps: true } })
export class Customer {
  @prop({ required: true, trim: true })
  public name!: string;

  @prop({ trim: true })
  public phone?: string;

  @prop({ trim: true, lowercase: true })
  public email?: string;

  @prop({ trim: true, uppercase: true })
  public gstin?: string;

  @prop({ trim: true, uppercase: true })
  public pan?: string;

  @prop({ trim: true })
  public address?: string;

  @prop({ trim: true })
  public state?: string;

  @prop({ trim: true })
  public contactPerson?: string;
}

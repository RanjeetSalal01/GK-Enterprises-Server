import { modelOptions, prop } from "@typegoose/typegoose";

@modelOptions({ schemaOptions: { timestamps: true } })
export class Product {
  @prop({ type: String, required: true, trim: true })
  public name!: string;

  @prop({ type: String, trim: true })
  public hsn?: string;

  @prop({ type: String, trim: true })
  public partNumber?: string;
}

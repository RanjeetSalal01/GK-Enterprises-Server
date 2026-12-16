import { modelOptions, prop } from "@typegoose/typegoose";
import mongoose from "mongoose";
import { isGstRate, isNonNegativeDecimal } from "../utils/decimalValidation";

@modelOptions({ schemaOptions: { timestamps: true } })
export class Product {
  @prop({ required: true, trim: true })
  public name!: string;

  @prop({ trim: true })
  public hsn?: string;

  @prop({ trim: true })
  public partNumber?: string;
}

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

  @prop({ trim: true })
  public unit?: string;

  @prop({
    required: true,
    type: () => mongoose.Schema.Types.Decimal128,
    validate: {
      validator: isNonNegativeDecimal,
      message: "Unit rate must be non-negative.",
    },
  })
  public unitRate!: mongoose.Types.Decimal128;

  @prop({
    required: true,
    type: () => mongoose.Schema.Types.Decimal128,
    validate: {
      validator: isGstRate,
      message: "GST rate must be between 0 and 100.",
    },
  })
  public gstRate!: mongoose.Types.Decimal128;
}

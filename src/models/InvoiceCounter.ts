import { index, modelOptions, prop } from '@typegoose/typegoose';

@modelOptions({ schemaOptions: { timestamps: true } })
@index({ year: 1 }, { unique: true })
export class InvoiceCounter {
  @prop({ required: true, min: 2000, max: 9999 })
  public year!: number;

  @prop({ required: true, min: 0, default: 0 })
  public sequence!: number;
}

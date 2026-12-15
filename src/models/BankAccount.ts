import { modelOptions, prop } from '@typegoose/typegoose';

@modelOptions({ schemaOptions: { timestamps: true } })
export class BankAccount {
  @prop({ required: true, trim: true })
  public name!: string;

  @prop({ trim: true })
  public bankName?: string;

  @prop({ trim: true })
  public accountNumber?: string;

  @prop({ trim: true })
  public branchName?: string;

  @prop({ trim: true, uppercase: true })
  public ifscCode?: string;
}

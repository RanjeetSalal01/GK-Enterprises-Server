import { getModelForClass } from "@typegoose/typegoose";
import { BankAccount } from "./BankAccount";
import { Company } from "./Company";
import { Customer } from "./Customer";
import { Invoice } from "./Invoice";
import { InvoiceCounter } from "./InvoiceCounter";
import { Product } from "./Product";

export const CompanyModel = getModelForClass(Company);
export const CustomerModel = getModelForClass(Customer);
export const ProductModel = getModelForClass(Product);
export const BankAccountModel = getModelForClass(BankAccount);
export const InvoiceModel = getModelForClass(Invoice);
export const InvoiceCounterModel = getModelForClass(InvoiceCounter);

export { BankAccount, Company, Customer, Invoice, InvoiceCounter, Product };

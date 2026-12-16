import { getModelForClass } from "@typegoose/typegoose";
import { Company } from "./Company.ts";
import { Customer } from "./Customer.ts";
import { Invoice } from "./Invoice.ts";
import { Product } from "./Product.ts";

export const CompanyModel = getModelForClass(Company);
export const CustomerModel = getModelForClass(Customer);
export const ProductModel = getModelForClass(Product);
export const InvoiceModel = getModelForClass(Invoice);

export { Company, Customer, Invoice, Product };

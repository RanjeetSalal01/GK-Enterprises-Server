import { getModelForClass } from "@typegoose/typegoose";
import { Company } from "./Company";
import { Customer } from "./Customer";
import { Invoice } from "./Invoice";
import { Product } from "./Product";

export const CompanyModel = getModelForClass(Company);
export const CustomerModel = getModelForClass(Customer);
export const ProductModel = getModelForClass(Product);
export const InvoiceModel = getModelForClass(Invoice);

export { Company, Customer, Invoice, Product };

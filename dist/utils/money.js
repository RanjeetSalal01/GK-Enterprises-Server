import { Decimal } from "decimal.js";
export const toPaise = (rupees) => new Decimal(rupees).times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
export const toRupees = (paise) => paise.div(100).toNumber();

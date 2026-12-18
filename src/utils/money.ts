import { Decimal } from "decimal.js";

export const toPaise = (rupees: Decimal.Value) =>
  new Decimal(rupees).times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);

export const toRupees = (paise: Decimal) => paise.div(100).toNumber();
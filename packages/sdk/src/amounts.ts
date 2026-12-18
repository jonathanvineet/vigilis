export const I128_MIN = -(1n << 127n);
export const I128_MAX = (1n << 127n) - 1n;

export function checkedI128(value: bigint): bigint {
  if (typeof value !== "bigint" || value < I128_MIN || value > I128_MAX) {
    throw new RangeError("Amount is outside the signed i128 range");
  }
  return value;
}

/** Convert a decimal string into indivisible token units without rounding. */
export function parseAmount(value: string, decimals: number): bigint {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 38) {
    throw new RangeError("Invalid token decimals");
  }
  if (typeof value !== "string" || !/^-?\d+(\.\d+)?$/.test(value)) {
    throw new TypeError("Amount must be a decimal string");
  }
  const negative = value.startsWith("-");
  const [whole, fraction = ""] = (negative ? value.slice(1) : value).split(".");
  if (fraction.length > decimals)
    throw new RangeError("Amount exceeds token precision");
  const units = BigInt(whole + fraction.padEnd(decimals, "0"));
  return checkedI128(negative ? -units : units);
}

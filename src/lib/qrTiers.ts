export const QR_TIER_OPTIONS = [
  { index: 0, amount: 49, label: "₹49 (Index 0)" },
  { index: 1, amount: 59, label: "₹59 (Index 1)" },
  { index: 2, amount: 69, label: "₹69 (Index 2)" },
  { index: 3, amount: 79, label: "₹79 (Index 3)" },
  { index: 4, amount: 89, label: "₹89 (Index 4)" },
  { index: 5, amount: 99, label: "₹99 (Index 5)" },
  { index: 6, amount: 109, label: "₹109 (Index 6)" },
] as const;

export const QR_AMOUNTS = QR_TIER_OPTIONS.map((t) => t.amount);

const INDEX_TO_AMOUNT: Record<number, number> = {
  0: 49,
  1: 59,
  2: 69,
  3: 79,
  4: 89,
  5: 99,
  6: 109,
};

const AMOUNT_TO_INDEX: Record<string, number> = {
  "49": 0,
  "59": 1,
  "69": 2,
  "79": 3,
  "89": 4,
  "99": 5,
  "109": 6,
};

export function getAmountFromQrValue(qrValue: number): number {
  return INDEX_TO_AMOUNT[qrValue] ?? 49;
}

export function getQrValueFromAmount(amount: string | number): number {
  const key = String(amount).trim();
  const idx = AMOUNT_TO_INDEX[key];
  if (idx === undefined) {
    throw new Error("Invalid amount selected. Allowed values: 49, 59, 69, 79, 89, 99, 109");
  }
  return idx;
}

export function isValidQrIndex(val: number): boolean {
  return Number.isInteger(val) && val >= 0 && val <= 6;
}

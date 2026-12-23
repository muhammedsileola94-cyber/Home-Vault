export const UNITS = [
  { value: "Pieces", label: "Pieces" },
  { value: "Kilograms", label: "Kilograms (kg)" },
  { value: "Grams", label: "Grams (g)" },
  { value: "Litres", label: "Litres (L)" },
  { value: "Bottles", label: "Bottles" },
  { value: "Packs", label: "Packs" },
  { value: "Bags", label: "Bags" },
  { value: "Cartons", label: "Cartons" },
  { value: "Cups", label: "Cups" },
  { value: "Other", label: "Other" },
];

type Parsed<T> = { value: T; error?: undefined } | { value?: undefined; error: string };

/** Accepts "5000", "5,000" or "5000.50". */
export function parseAmount(raw: unknown): Parsed<number> {
  const text = String(raw ?? "").replace(/[,\s₦]/g, "");
  if (!text) return { error: "Enter the amount collected." };
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return { error: "Enter the amount in numbers, like 5000 or 5000.50." };
  const value = Number(text);
  if (value <= 0) return { error: "The amount must be more than zero." };
  if (value > 999_999_999) return { error: "That amount is too large. Please check it." };
  return { value };
}

export function parseQuantity(raw: unknown): Parsed<number> {
  const text = String(raw ?? "").replace(/[,\s]/g, "");
  if (!text) return { error: "Enter the quantity." };
  if (!/^(\d+(\.\d{1,3})?|\.\d{1,3})$/.test(text)) return { error: "Enter the quantity in numbers, like 2 or 0.5." };
  const value = Number(text);
  if (value <= 0) return { error: "The quantity must be more than zero." };
  if (value > 999_999) return { error: "That quantity is too large. Please check it." };
  return { value };
}

export function parseFood(form: { item: unknown; unit: unknown; otherUnit: unknown }) {
  const item = String(form.item ?? "").trim().replace(/\s+/g, " ");
  if (!item) return { error: "Enter the name of the food item." };
  if (item.length > 100) return { error: "The item name is too long (100 characters at most)." };
  let unit = String(form.unit ?? "").trim();
  if (unit === "Other") unit = String(form.otherUnit ?? "").trim() || "Other";
  if (!unit) return { error: "Choose a unit of measurement." };
  if (unit.length > 30) return { error: "The unit is too long (30 characters at most)." };
  return { value: { item, unit } };
}

/** Keeps digits and one decimal point, and adds thousands commas while typing. */
export function formatAmountInput(raw: string) {
  const [head, ...rest] = raw.replace(/[^\d.]/g, "").split(".");
  const digits = head.replace(/^0+(?=\d)/, "").slice(0, 9).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return rest.length ? `${digits || "0"}.${rest.join("").slice(0, 2)}` : digits;
}

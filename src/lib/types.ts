export type Role = "admin" | "member";

export type Profile = {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  is_active: boolean;
  created_at: string;
};

export type Transaction = {
  id: string;
  reference: string;
  user_id: string;
  transaction_type: "cash" | "food";
  description: string | null;
  amount: number | null;
  item_name: string | null;
  quantity: number | null;
  unit: string | null;
  created_at: string;
  updated_at: string;
  status: "active" | "voided";
};

export type AuditLog = {
  id: number;
  transaction_id: string;
  admin_id: string;
  action: "corrected" | "voided" | "restored";
  reason: string;
  previous_data: Transaction;
  new_data: Transaction;
  created_at: string;
};

export type MemberTotal = {
  user_id: string;
  cash_total: number;
  cash_count: number;
  food_count: number;
  items_total: number;
};

export type PurchaseItem = {
  id: string;
  item_name: string;
  quantity: string | null;
  price: number;
  created_at: string;
  removed_at: string | null;
};

/** Items listed against each cash record, by transaction id. */
export type ItemTotals = Record<string, { total: number; items: string }>;

export type DayTotal = { day: string; cash_total: number; cash_count: number; food_count: number };

export type FoodTotal = {
  user_id: string;
  item_name: string;
  unit: string;
  quantity: number;
  times: number;
};

export type Names = Record<string, string>;

export type ActionResult = { ok: true; message: string } | { ok: false; message: string };

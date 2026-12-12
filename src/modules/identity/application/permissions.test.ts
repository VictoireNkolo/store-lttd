import { describe, expect, it } from "vitest";
import { DEFAULT_ROLE_PERMISSIONS, PERMISSION_KEYS, ROLE_CODES, can, type PermissionKey, type SystemRoleCode } from "./permissions";

// Matrix of docs/back-office/02 §2: G = manage, L = read, - = no access. Columns: SA, AB, ED, GC.
const MATRIX: Record<PermissionKey, [string, string, string, string]> = {
  dashboard: ["L", "L", "L", "L"],
  categories: ["G", "G", "L", "L"],
  series: ["G", "G", "L", "L"],
  products: ["G", "G", "L", "L"],
  stock: ["G", "G", "L", "G"],
  campaigns: ["G", "G", "L", "-"],
  featured: ["G", "G", "G", "-"],
  home: ["G", "G", "G", "-"],
  ambassadors: ["G", "G", "G", "-"],
  rewards: ["G", "G", "G", "-"],
  partners: ["G", "G", "G", "-"],
  pages: ["G", "G", "G", "-"],
  menus: ["G", "G", "G", "-"],
  credit: ["G", "L", "L", "-"],
  media: ["G", "G", "G", "L"],
  seo: ["G", "G", "G", "-"],
  socialAccounts: ["G", "L", "-", "-"],
  socialPosts: ["G", "G", "G", "-"],
  orders: ["G", "G", "-", "G"],
  messages: ["G", "G", "-", "G"],
  delivery: ["G", "G", "-", "L"],
  settings: ["G", "L", "-", "-"],
  users: ["G", "-", "-", "-"],
  auditLog: ["L", "-", "-", "-"],
};

const COLUMN: Record<SystemRoleCode, number> = { SUPER_ADMIN: 0, SHOP_ADMIN: 1, EDITOR: 2, ORDER_MANAGER: 3 };

describe("[BO-02.1] default permission matrix", () => {
  it("covers the 24 module keys", () => {
    expect(PERMISSION_KEYS).toHaveLength(24);
    expect([...PERMISSION_KEYS].sort()).toEqual(Object.keys(MATRIX).sort());
  });

  const cells = ROLE_CODES.flatMap((role) => PERMISSION_KEYS.map((key) => [role, key] as const));

  it.each(cells)("%s on %s matches the matrix", (role, key) => {
    const expected = MATRIX[key][COLUMN[role]];
    const permissions = DEFAULT_ROLE_PERMISSIONS[role];

    expect(can(permissions, key, "read")).toBe(expected === "G" || expected === "L");
    expect(can(permissions, key, "manage")).toBe(expected === "G");
  });
});

describe("can", () => {
  it("denies a key missing from the role permissions", () => {
    expect(can({}, "orders", "read")).toBe(false);
  });

  it("[BO-02.2] lets the order manager manage stock but not products", () => {
    const orderManager = DEFAULT_ROLE_PERMISSIONS.ORDER_MANAGER;

    expect(can(orderManager, "stock", "manage")).toBe(true);
    expect(can(orderManager, "products", "manage")).toBe(false);
  });
});

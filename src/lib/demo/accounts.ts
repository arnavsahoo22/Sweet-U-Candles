/** Fictional accounts published in the project README and created by the seed. */
export const DEMO_ACCOUNTS = {
  customer: { email: "customer.demo@example.com", password: "SweetCandles2026", role: "CUSTOMER" },
  owner: { email: "admin.demo@example.com", password: "SweetAdmin2026", role: "ADMIN" },
} as const;

export type DemoRole = keyof typeof DEMO_ACCOUNTS;

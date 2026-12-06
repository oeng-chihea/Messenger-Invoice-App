export const ROLES = ['admin', 'staff', 'tester'] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  'add_product',
  'print_queue',
  'front_store',
  'inventory',
  'on_the_way',
  'add_combo',
  'sale_report',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export interface AuthUser {
  id: string;
  username: string;
  displayName: string | null;
  role: Role;
  permissions: Permission[];
}

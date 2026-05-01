import type { User } from '@inventory/shared';

export function canWrite(user: User | null | undefined, _departmentId?: string): boolean {
  if (!user) return false;
  if (isAdmin(user)) return true;
  if (user.roleName === 'manager') return true;
  if (user.roleName === 'staff_readwrite') return true;
  return false;
}

export function canManage(user: User | null | undefined, _departmentId?: string): boolean {
  if (!user) return false;
  return isAdmin(user) || user.roleName === 'manager';
}

export function isAdmin(user: User | null | undefined): boolean {
  if (!user) return false;
  return user.roleName === 'admin' || user.roleName === 'super_admin';
}

export function isAdminOrManager(user: User | null | undefined): boolean {
  if (!user) return false;
  return isAdmin(user) || user.roleName === 'manager';
}

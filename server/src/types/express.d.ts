import { RoleName } from '@inventory/shared';

// Augment Express Request to include the authenticated user
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        roleId: string;
        roleName: RoleName;
      };
    }
  }
}

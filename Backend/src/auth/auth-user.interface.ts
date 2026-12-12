import { UserRole } from '../users/schemas/users.schema.js';

// Shape of the authenticated user attached to the request by JwtAuthGuard.
export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

// Claims stored in the JWT.
export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  // tokenVersion of the user when the token was issued; absent in old tokens.
  ver?: number;
}

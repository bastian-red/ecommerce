import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Role } from '@shop/shared';
import type { Request } from 'express';
import jwt from 'jsonwebtoken';
import { CONFIG, type AppConfig } from '../config/config';

export interface ServiceTokenPayload {
  /** User id. */
  sub: string;
  email: string;
  role: Role;
}

export interface AuthedRequest extends Request {
  user?: { id: string; email: string; role: Role };
}

/** The payload behind an Authorization header, or null when the token does not verify. */
export function readServiceToken(
  header: string | undefined,
  secret: string,
): ServiceTokenPayload | null {
  if (!header?.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(header.slice('Bearer '.length), secret, {
      algorithms: ['HS256'],
    }) as ServiceTokenPayload;
    return payload.sub ? payload : null;
  } catch {
    return null;
  }
}

/**
 * Verifies the short-lived HS256 service token the web app mints from the shared
 * AUTH_SECRET, and attaches the user to the request.
 *
 * The web app owns the Auth.js session cookie; the API never sees it. That split
 * means the API has no session store, no cookie parsing and no CSRF surface: it
 * only ever accepts a bearer token it can verify with a secret it already holds.
 *
 * `algorithms: ['HS256']` is not decoration. Without it, a token with
 * `"alg": "none"` verifies against any secret, which is the oldest JWT bypass
 * there is.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(CONFIG) private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }
    const payload = readServiceToken(header, this.config.authSecret);
    if (!payload) throw new UnauthorizedException('Invalid token');
    request.user = {
      id: payload.sub,
      email: payload.email,
      // A token with no role is treated as a customer. Defaulting the other
      // way would turn a malformed token into an admin.
      role: payload.role === 'ADMIN' ? 'ADMIN' : 'CUSTOMER',
    };
    return true;
  }
}

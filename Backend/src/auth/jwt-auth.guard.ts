import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Request } from 'express';
import { Model } from 'mongoose';
import { User } from '../users/schemas/users.schema.js';
import { AuthUser, JwtPayload } from './auth-user.interface.js';

export type AuthenticatedRequest = Request & { user: AuthUser };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    @InjectModel(User.name) private readonly users: Model<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException();
    }

    let user: AuthUser | null;
    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      user = await this.currentUser(payload);
    } catch {
      throw new UnauthorizedException();
    }
    if (!user) {
      throw new UnauthorizedException();
    }
    request.user = user;
    return true;
  }

  // The role comes from the database, so a demoted or deleted account loses
  // access at once; a raised tokenVersion revokes tokens issued before it.
  private async currentUser(payload: JwtPayload): Promise<AuthUser | null> {
    const user = await this.users
      .findById(payload.sub)
      .select('email role tokenVersion')
      .exec();
    if (!user || (user.tokenVersion ?? 0) !== (payload.ver ?? 0)) {
      return null;
    }
    return { id: payload.sub, email: user.email, role: user.role };
  }
}

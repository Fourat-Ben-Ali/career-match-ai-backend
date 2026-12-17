import { DataSource } from 'typeorm';
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { AuthenticatedUser } from './current-user.decorator';

type JwtPayload = {
  version: number;
  email: string;
  sub: string;
};

type AuthenticatedRequest = Request & { user?: AuthenticatedUser };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly db: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const [scheme, token] = authorization?.split(' ') ?? [];

    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('A valid access token is required.');
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      if (
        !payload.sub ||
        !payload.email ||
        !(
          await this.db.query(
            'SELECT 1 FROM users WHERE id=$1 AND version=$2',
            [payload.sub, payload.version],
          )
        ).length
      ) {
        throw new UnauthorizedException('The access token is invalid.');
      }
      request.user = { email: payload.email, id: payload.sub };
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException(
        'The access token is invalid or expired.',
      );
    }
  }
}

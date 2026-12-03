import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class OptionalAuthenticatedGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization;
    if (header === undefined) {
      request.user = null;
      return true;
    }

    const match = typeof header === 'string' && /^Bearer (\S+)$/i.exec(header);
    if (!match) throw new UnauthorizedException('Invalid authorization header.');

    let payload;
    try { payload = await this.jwt.verifyAsync(match[1]); }
    catch { throw new UnauthorizedException('Your session has expired. Please log in again.'); }

    if (!['student', 'admin', 'super_admin'].includes(String(payload.role || '').trim().toLowerCase())) {
      throw new ForbiddenException('Student or admin access required.');
    }
    request.user = payload;
    return true;
  }
}

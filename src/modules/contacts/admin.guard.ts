import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext) {
    const header = context.switchToHttp().getRequest().headers.authorization;
    const match = typeof header === 'string' && /^Bearer (\S+)$/i.exec(header);
    if (!match) throw new UnauthorizedException('Admin login required');
    let payload;
    try {
      payload = await this.jwt.verifyAsync(match[1]);
    } catch {
      throw new UnauthorizedException('Session expired. Please log in again.');
    }
    const role = typeof payload.role === 'string' ? payload.role.trim().toLowerCase() : '';
    if (!['admin', 'super_admin'].includes(role)) {
      throw new ForbiddenException('Admin access required');
    }
    return true;
  }
}

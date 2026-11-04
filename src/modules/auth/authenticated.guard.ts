import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthenticatedGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}
  async canActivate(context: ExecutionContext) {
    const header = context.switchToHttp().getRequest().headers.authorization;
    const match = typeof header === 'string' && /^Bearer (\S+)$/i.exec(header);
    if (!match) throw new UnauthorizedException('Please log in to submit an enquiry.');
    let payload;
    try { payload = await this.jwt.verifyAsync(match[1]); }
    catch { throw new UnauthorizedException('Your session has expired. Please log in again.'); }
    if (!['student', 'admin', 'super_admin'].includes(String(payload.role || '').trim().toLowerCase())) {
      throw new ForbiddenException('Student or admin access required.');
    }
    context.switchToHttp().getRequest().user = payload;
    return true;
  }
}

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../database/database.service';
import { AdminLoginDto } from './dto/admin-login.dto';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  async validateAdmin(dto: AdminLoginDto) {
    const { email, password } = dto;
    const res = await this.db.query(
      'SELECT id, name, email, password, role FROM admins WHERE email = $1 LIMIT 1',
      [email.toLowerCase().trim()],
    );

    if (res.rows.length === 0) {
      throw new UnauthorizedException('Invalid admin email or password');
    }

    const admin = res.rows[0];
    const isMatch = await bcrypt.compare(password, admin.password);

    if (!isMatch) {
      throw new UnauthorizedException('Invalid admin email or password');
    }

    const payload = {
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      status: 'success',
      message: 'Admin authenticated successfully',
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: '24h',
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
    };
  }
}

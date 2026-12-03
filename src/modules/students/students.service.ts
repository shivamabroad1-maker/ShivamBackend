import {
  Injectable,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../database/database.service';
import { RegisterStudentDto } from './dto/register-student.dto';
import { StudentLoginDto } from './dto/student-login.dto';
import * as bcrypt from 'bcryptjs';
import { randomInt, createHash, timingSafeEqual } from 'crypto';

@Injectable()
export class StudentsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Registers a new student and saves their details in PostgreSQL
   */
  async register(dto: RegisterStudentDto) {
    const {
      fullName,
      email,
      phone,
      password,
      preferredCountry = 'UK',
      preferredCourse = null,
      preferredCollege = null,
    } = dto;

    const normalizedEmail = email.toLowerCase().trim();

    // 1. Check if email already exists
    const existing = await this.db.query(
      'SELECT id FROM students WHERE LOWER(email) = $1 LIMIT 1',
      [normalizedEmail],
    );

    if (existing.rows.length > 0) {
      throw new ConflictException('A student account with this email already exists');
    }

    // 2. Hash password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // 3. Insert student record
    const insertQuery = `
      INSERT INTO students (
        name,
        email,
        phone,
        password,
        country,
        course,
        preferred_college,
        status,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
      RETURNING id, name, email, phone, country, course, preferred_college, status, created_at;
    `;

    try {
      const result = await this.db.query(insertQuery, [
        fullName.trim(),
        normalizedEmail,
        phone.trim(),
        hashedPassword,
        preferredCountry,
        preferredCourse,
        preferredCollege,
        'Active',
      ]);

      const student = result.rows[0];

      return {
        status: 'success',
        message: 'Student registered successfully',
        student: {
          id: student.id,
          name: student.name,
          email: student.email,
          phone: student.phone,
          country: student.country,
          course: student.course,
          preferredCollege: student.preferred_college,
          status: student.status,
          createdAt: student.created_at,
        },
      };
    } catch (error) {
      if (error.code === '23505') {
        throw new ConflictException('A student with this email already exists');
      }
      throw new InternalServerErrorException(error.message || 'Failed to register student');
    }
  }

  /**
   * Fetches all registered students (for Admin dashboard)
   */
  async findAll() {
    const query = `
      SELECT 
        id, 
        name, 
        email, 
        phone, 
        country, 
        COALESCE(course, 'General Enrolment') as course, 
        preferred_college, 
        status, 
        TO_CHAR(created_at, 'YYYY-MM-DD') as date
      FROM students 
      ORDER BY created_at DESC;
    `;
    const res = await this.db.query(query);
    return {
      status: 'success',
      count: res.rows.length,
      data: res.rows,
    };
  }

  /**
   * Get single student by ID
   */
  async findOne(id: number) {
    const res = await this.db.query(
      `SELECT id, name, email, phone, country, course, preferred_college, status, created_at 
       FROM students WHERE id = $1 LIMIT 1`,
      [id],
    );
    if (res.rows.length === 0) {
      throw new NotFoundException('Student not found');
    }
    return {
      status: 'success',
      data: res.rows[0],
    };
  }

  /**
   * Student Login authentication by Email or Mobile Number
   */
  async login(dto: StudentLoginDto) {
    const { identifier, password } = dto;
    const cleanIdentifier = identifier.trim();
    const isEmail = cleanIdentifier.includes('@');
    const phone = cleanIdentifier.replace(/[\s+()-]/g, '');
    if (!isEmail && !/^\d{10,15}$/.test(phone)) {
      throw new UnauthorizedException('Invalid email/mobile number or password');
    }

    const phoneColumn = "regexp_replace(phone, '[^0-9]', '', 'g')";
    let match = 'LOWER(email) = $1';
    if (!isEmail) {
      match = `${phoneColumn} = $1`;
      if (phone.length === 10) {
        match = `RIGHT(${phoneColumn}, 10) = $1`;
      } else if (phone.length === 12 && phone.startsWith('91')) {
        match += ` OR ${phoneColumn} = RIGHT($1, 10)`;
      }
    }
    const res = await this.db.query(
      `SELECT id, name, email, phone, password, country, course, preferred_college, status, created_at
       FROM students WHERE ${match} LIMIT 2`,
      [isEmail ? cleanIdentifier.toLowerCase() : phone],
    );

    if (res.rows.length > 1) {
      throw new UnauthorizedException('Please sign in with your email address.');
    }
    if (res.rows.length === 0) {
      throw new UnauthorizedException('Invalid email/mobile number or password');
    }

    const student = res.rows[0];
    const isMatch = await bcrypt.compare(password, student.password);

    if (!isMatch) {
      throw new UnauthorizedException('Invalid email/mobile number or password');
    }

    const payload = {
      sub: student.id,
      email: student.email,
      name: student.name,
      role: 'student',
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      status: 'success',
      message: 'Student logged in successfully',
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: '7d',
      student: {
        id: student.id,
        name: student.name,
        email: student.email,
        phone: student.phone,
        country: student.country,
        course: student.course,
        preferredCollege: student.preferred_college,
        status: student.status,
        createdAt: student.created_at,
      },
    };
  }

  async requestPasswordReset(email: string) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const genericResponse = { message: 'If an account exists for that email, a verification code has been sent.' };
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!apiKey || !from) throw new InternalServerErrorException('Password recovery email is not configured');
    const result = await this.db.query(
      'SELECT id, name, reset_code_requested_at FROM students WHERE LOWER(email) = $1 LIMIT 1',
      [normalizedEmail],
    );
    if (!result.rows.length) return genericResponse;

    const student = result.rows[0];
    if (student.reset_code_requested_at && Date.now() - new Date(student.reset_code_requested_at).getTime() < 60_000) return genericResponse;

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const codeHash = createHash('sha256').update(`${code}:${process.env.JWT_SECRET || ''}`).digest('hex');
    await this.db.query(
      `UPDATE students SET reset_code_hash = $1, reset_code_expires_at = NOW() + INTERVAL '15 minutes', reset_code_requested_at = NOW(), reset_code_attempts = 0 WHERE id = $2`,
      [codeHash, student.id],
    );

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [normalizedEmail],
        subject: 'Your Shivam Abroad password reset code',
        html: `<p>Hello ${String(student.name).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])},</p><p>Your password reset code is <strong>${code}</strong>.</p><p>This code expires in 15 minutes. If you did not request this, you can ignore this email.</p>`,
      }),
    });
    if (!response.ok) {
      await this.db.query('UPDATE students SET reset_code_hash = NULL, reset_code_expires_at = NULL, reset_code_requested_at = NULL WHERE id = $1', [student.id]);
      throw new InternalServerErrorException('Could not send the recovery email. Please try again later.');
    }
    return genericResponse;
  }

  async resetPassword(email: string, code: string, newPassword: string) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const result = await this.db.query(
      `SELECT id, reset_code_hash, reset_code_attempts FROM students WHERE LOWER(email) = $1 AND reset_code_expires_at > NOW() LIMIT 1`,
      [normalizedEmail],
    );
    if (!result.rows.length || result.rows[0].reset_code_attempts >= 5) throw new UnauthorizedException('Invalid or expired code. Request a new code.');
    const student = result.rows[0];
    const codeHash = createHash('sha256').update(`${code}:${process.env.JWT_SECRET || ''}`).digest('hex');
    const expectedHash = Buffer.from(String(student.reset_code_hash || ''), 'hex');
    const providedHash = Buffer.from(codeHash, 'hex');
    if (expectedHash.length !== providedHash.length || !timingSafeEqual(expectedHash, providedHash)) {
      await this.db.query('UPDATE students SET reset_code_attempts = reset_code_attempts + 1 WHERE id = $1', [student.id]);
      throw new UnauthorizedException('Invalid or expired code. Request a new code.');
    }
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await this.db.query(
      `UPDATE students SET password = $1, reset_code_hash = NULL, reset_code_expires_at = NULL, reset_code_requested_at = NULL, reset_code_attempts = 0, updated_at = NOW() WHERE id = $2`,
      [hashedPassword, student.id],
    );
    return { message: 'Password reset successfully. You can now sign in with your new password.' };
  }
}

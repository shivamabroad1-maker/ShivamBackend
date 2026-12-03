import {
  Injectable,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
  OnModuleInit,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../database/database.service';
import { RegisterStudentDto } from './dto/register-student.dto';
import { StudentLoginDto } from './dto/student-login.dto';
import * as bcrypt from 'bcryptjs';
import { randomInt, createHash, timingSafeEqual } from 'crypto';
import { EmailService } from '../email/email.service';

@Injectable()
export class StudentsService implements OnModuleInit {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
  ) {}

  async onModuleInit() {
    await this.db.query('ALTER TABLE students ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE');
    await this.db.query('ALTER TABLE students ADD COLUMN IF NOT EXISTS verification_code_hash VARCHAR(64)');
    await this.db.query('ALTER TABLE students ADD COLUMN IF NOT EXISTS verification_code_expires_at TIMESTAMPTZ');
    await this.db.query('ALTER TABLE students ADD COLUMN IF NOT EXISTS verification_code_sent_at TIMESTAMPTZ');
    await this.db.query('ALTER TABLE students ADD COLUMN IF NOT EXISTS verification_code_attempts INTEGER NOT NULL DEFAULT 0');
    await this.db.query('ALTER TABLE students ADD COLUMN IF NOT EXISTS reset_code_hash VARCHAR(64)');
    await this.db.query('ALTER TABLE students ADD COLUMN IF NOT EXISTS reset_code_expires_at TIMESTAMPTZ');
    await this.db.query('ALTER TABLE students ADD COLUMN IF NOT EXISTS reset_code_requested_at TIMESTAMPTZ');
    await this.db.query('ALTER TABLE students ADD COLUMN IF NOT EXISTS reset_code_attempts INTEGER NOT NULL DEFAULT 0');
  }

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
      const existingStudent = await this.db.query('SELECT id, name, email_verified FROM students WHERE LOWER(email) = $1 LIMIT 1', [normalizedEmail]);
      if (existingStudent.rows[0]?.email_verified) throw new ConflictException('A student account with this email already exists');
      const sent = await this.sendVerificationCode(existingStudent.rows[0].id, existingStudent.rows[0].name, normalizedEmail);
      return { status: 'pending_verification', message: sent ? 'A verification code has been sent to your email.' : 'Account created. Use resend verification after email delivery is configured.', email: normalizedEmail, emailSent: sent };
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
        email_verified,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, NOW(), NOW())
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
      const emailSent = await this.sendVerificationCode(student.id, student.name, student.email);

      return {
        status: 'pending_verification',
        message: emailSent ? 'A verification code has been sent to your email.' : 'Account created. Use resend verification after email delivery is configured.',
        email: student.email,
        emailSent,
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
      `SELECT id, name, email, phone, password, country, course, preferred_college, status, created_at, email_verified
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
    if (!student.email_verified) throw new UnauthorizedException('Verify your email address before signing in.');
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

  private hashVerificationCode(code: string) {
    return createHash('sha256').update(`${code}:${process.env.JWT_SECRET || ''}`).digest('hex');
  }

  private escapeHtml(value: string) {
    return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }

  private async sendVerificationCode(studentId: number, name: string, email: string) {
    const previous = await this.db.query('SELECT verification_code_sent_at FROM students WHERE id = $1', [studentId]);
    const sentAt = previous.rows[0]?.verification_code_sent_at;
    if (sentAt && Date.now() - new Date(sentAt).getTime() < 60_000) return false;
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.db.query(
      `UPDATE students SET verification_code_hash = $1, verification_code_expires_at = NOW() + INTERVAL '15 minutes', verification_code_sent_at = NOW(), verification_code_attempts = 0 WHERE id = $2 AND email_verified = FALSE`,
      [this.hashVerificationCode(code), studentId],
    );
    const sent = await this.emailService.send(
      email,
      'Verify your Shivam Abroad account',
      `<p>Hello ${this.escapeHtml(name)},</p><p>Your email verification code is <strong>${code}</strong>.</p><p>This code expires in 15 minutes. If you did not create this account, you can ignore this email.</p>`,
    );
    if (!sent) await this.db.query('UPDATE students SET verification_code_hash = NULL, verification_code_expires_at = NULL, verification_code_sent_at = NULL WHERE id = $1', [studentId]);
    return sent;
  }

  async resendVerification(email: string) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const result = await this.db.query('SELECT id, name, email_verified FROM students WHERE LOWER(email) = $1 LIMIT 1', [normalizedEmail]);
    if (!result.rows.length || result.rows[0].email_verified) return { message: 'If the account needs verification, a code has been sent.' };
    const sent = await this.sendVerificationCode(result.rows[0].id, result.rows[0].name, normalizedEmail);
    return { message: sent ? 'If the account needs verification, a code has been sent.' : 'Email could not be sent. Please try again later.' };
  }

  async verifyEmail(email: string, code: string) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const result = await this.db.query(
      `SELECT id, verification_code_hash, verification_code_attempts FROM students WHERE LOWER(email) = $1 AND email_verified = FALSE AND verification_code_expires_at > NOW() LIMIT 1`,
      [normalizedEmail],
    );
    if (!result.rows.length || result.rows[0].verification_code_attempts >= 5) throw new UnauthorizedException('Invalid or expired code. Request a new code.');
    const student = result.rows[0];
    const expected = Buffer.from(String(student.verification_code_hash || ''), 'hex');
    const provided = Buffer.from(this.hashVerificationCode(code), 'hex');
    if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
      await this.db.query('UPDATE students SET verification_code_attempts = verification_code_attempts + 1 WHERE id = $1', [student.id]);
      throw new UnauthorizedException('Invalid or expired code. Request a new code.');
    }
    await this.db.query(
      `UPDATE students SET email_verified = TRUE, verification_code_hash = NULL, verification_code_expires_at = NULL, verification_code_sent_at = NULL, verification_code_attempts = 0, updated_at = NOW() WHERE id = $1`,
      [student.id],
    );
    return { message: 'Email verified. You can now sign in.' };
  }
}

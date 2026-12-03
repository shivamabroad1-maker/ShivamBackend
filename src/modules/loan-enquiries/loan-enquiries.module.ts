import { Body, Controller, Get, Injectable, Module, NotFoundException, OnModuleInit, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { AuthModule } from '../auth/auth.module';
import { AuthenticatedGuard } from '../auth/authenticated.guard';
import { AdminGuard } from '../contacts/admin.guard';
import { DatabaseService } from '../database/database.service';
import { EmailModule } from '../email/email.module';
import { EmailService } from '../email/email.service';
import { CreateEnquiryDto, UpdateEnquiryDto } from '../enquiries/enquiry.dto';

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;
export class CreateLoanEnquiryDto extends CreateEnquiryDto {
  @IsInt({ message: 'Enter the loan amount in whole Indian rupees.' })
  @Min(1, { message: 'Loan amount must be greater than zero.' })
  @Max(1000000000, { message: 'Loan amount must not exceed 100 crore rupees.' })
  amount: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  course?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  provider?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(5000)
  message?: string;
}

@Injectable()
export class LoanEnquiriesService implements OnModuleInit {
  constructor(private readonly db: DatabaseService, private readonly emailService: EmailService) {}
  async onModuleInit() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS loan_enquiries (
      id SERIAL PRIMARY KEY,
      student_id INTEGER REFERENCES students(id),
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      phone VARCHAR(50) NOT NULL,
      preferred_country VARCHAR(100) NOT NULL,
      preferred_college VARCHAR(255),
      amount BIGINT NOT NULL CHECK (amount > 0),
      course VARCHAR(255),
      provider VARCHAR(255),
      message TEXT,
      status VARCHAR(50) NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'In Progress', 'Replied')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
  }
  async create(dto: CreateLoanEnquiryDto, studentId: number | null) {
    const result = await this.db.query(`INSERT INTO loan_enquiries
      (student_id, name, email, phone, preferred_country, preferred_college, amount, course, provider, message)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [studentId, dto.name, dto.email, dto.phone, dto.preferredCountry, dto.preferredCollege || null, dto.amount, dto.course || null, dto.provider || null, dto.message || null]);
    return { id: result.rows[0].id, message: 'Loan enquiry submitted successfully' };
  }
  async findAll() {
    const result = await this.db.query('SELECT * FROM loan_enquiries ORDER BY created_at DESC, id DESC');
    return result.rows;
  }
  async update(id: number, status: string) {
    const previous = await this.db.query('SELECT status, student_id FROM loan_enquiries WHERE id = $1', [id]);
    if (!previous.rows.length) throw new NotFoundException('Loan enquiry not found');
    const result = await this.db.query('UPDATE loan_enquiries SET status = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *', [id, status]);
    if (!result.rows.length) throw new NotFoundException('Loan enquiry not found');
    if (previous.rows[0].status !== status) {
      const student = previous.rows[0].student_id
        ? await this.db.query('SELECT name, email FROM students WHERE id = $1 AND email_verified = TRUE', [previous.rows[0].student_id])
        : await this.db.query('SELECT name, email FROM students WHERE LOWER(email) = LOWER($1) AND email_verified = TRUE LIMIT 1', [result.rows[0].email]);
      if (student.rows.length) {
        const safeName = String(student.rows[0].name).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
        await this.emailService.send(student.rows[0].email, 'Your loan enquiry status was updated', `<p>Hello ${safeName},</p><p>The status of your loan enquiry #${id} is now <strong>${status}</strong>.</p><p>Sign in to your student account to view your enquiry details.</p>`);
      }
    }
    return result.rows[0];
  }
}

@Controller('api/loan-enquiries')
export class LoanEnquiriesController {
  constructor(private readonly service: LoanEnquiriesService) {}
  @Post()
  @UseGuards(AuthenticatedGuard)
  create(@Body() dto: CreateLoanEnquiryDto, @Req() request: any) {
    return this.service.create(dto, request.user.role === 'student' ? request.user.sub : null);
  }
  @Get()
  @UseGuards(AdminGuard)
  list() { return this.service.findAll(); }
  @Patch(':id')
  @UseGuards(AdminGuard)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateEnquiryDto) {
    return this.service.update(id, dto.status);
  }
}
@Module({ imports: [AuthModule, EmailModule], controllers: [LoanEnquiriesController], providers: [LoanEnquiriesService, AdminGuard, AuthenticatedGuard] })
export class LoanEnquiriesModule {}

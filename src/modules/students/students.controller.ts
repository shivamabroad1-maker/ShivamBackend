import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { StudentsService } from './students.service';
import { AdminGuard } from '../contacts/admin.guard';
import { RegisterStudentDto } from './dto/register-student.dto';
import { StudentLoginDto } from './dto/student-login.dto';
import { RequestPasswordResetDto, ResetPasswordDto } from './dto/password-reset.dto';
import { VerifyStudentEmailDto } from './dto/verify-student-email.dto';

@Controller('api/students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  /**
   * POST /api/students/register
   * Registers a new student and saves their details in the database
   */
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() dto: RegisterStudentDto) {
    return this.studentsService.register(dto);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() dto: VerifyStudentEmailDto) {
    return this.studentsService.verifyEmail(dto.email, dto.code);
  }

  @Post('verify-email/resend')
  @HttpCode(HttpStatus.OK)
  async resendVerification(@Body() dto: RequestPasswordResetDto) {
    return this.studentsService.resendVerification(dto.email);
  }

  /**
   * POST /api/students/login
   * Authenticates student with email & password
   */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: StudentLoginDto) {
    return this.studentsService.login(dto);
  }

  @Post('password-reset/request')
  @HttpCode(HttpStatus.OK)
  async requestPasswordReset(@Body() dto: RequestPasswordResetDto) {
    return this.studentsService.requestPasswordReset(dto.email);
  }

  @Post('password-reset/confirm')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.studentsService.resetPassword(dto.email, dto.code, dto.newPassword);
  }

  /**
   * GET /api/students
   * Returns all students for the admin console / student list
   */
  @Get()
  @UseGuards(AdminGuard)
  async findAll() {
    return this.studentsService.findAll();
  }

  /**
   * GET /api/students/:id
   * Returns a single student's details
   */
  @Get(':id')
  @UseGuards(AdminGuard)
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.studentsService.findOne(id);
  }
}

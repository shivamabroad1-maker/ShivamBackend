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

  /**
   * POST /api/students/login
   * Authenticates student with email & password
   */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: StudentLoginDto) {
    return this.studentsService.login(dto);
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

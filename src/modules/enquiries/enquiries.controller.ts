import { Body, Controller, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../contacts/admin.guard';
import { AuthenticatedGuard } from '../auth/authenticated.guard';
import { OptionalAuthenticatedGuard } from '../auth/optional-authenticated.guard';
import { CreateEnquiryDto, UpdateEnquiryDto } from './enquiry.dto';
import { EnquiriesService } from './enquiries.service';

@Controller('api/enquiries')
export class EnquiriesController {
  constructor(private readonly enquiries: EnquiriesService) {}

  @Post()
  @UseGuards(OptionalAuthenticatedGuard)
  create(@Body() dto: CreateEnquiryDto, @Req() request: any) {
    const role = String(request.user?.role || '').trim().toLowerCase();
    return this.enquiries.create(dto, role === 'student' ? request.user.sub : null);
  }

  @Get('mine')
  @UseGuards(AuthenticatedGuard)
  findMine(@Req() request: any) {
    if (request.user.role !== 'student') throw new ForbiddenException('Student access required.');
    return this.enquiries.findMine(request.user.sub);
  }

  @Get()
  @UseGuards(AdminGuard)
  findAll() { return this.enquiries.findAll(); }

  @Patch(':id')
  @UseGuards(AdminGuard)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateEnquiryDto) {
    return this.enquiries.update(id, dto.status);
  }
}

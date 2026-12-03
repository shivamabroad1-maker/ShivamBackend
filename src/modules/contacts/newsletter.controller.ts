import { Body, Controller, Post } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';
import { ContactsService } from './contacts.service';

class SubscribeDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsEmail()
  @MaxLength(255)
  email: string;
}

@Controller('api/newsletter')
export class NewsletterController {
  constructor(private readonly contacts: ContactsService) {}

  @Post()
  subscribe(@Body() dto: SubscribeDto) {
    return this.contacts.subscribe(dto.email);
  }
}

import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;

export class CreateContactDto {
  @Transform(trim)
  @IsString()
  @Length(1, 255, { message: 'Please enter your full name (up to 255 characters).' })
  name: string;

  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  @MaxLength(255)
  email: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  @Matches(/^(?:(?=(?:\D*\d){7,15}\D*$)\+?\d[\d ().-]*)?$/, { message: 'Enter a valid phone number with 7–15 digits, such as +91 98765 43210.' })
  phone?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  subject?: string;

  @Transform(trim)
  @IsString()
  @Length(1, 10000, { message: 'Please enter your message (up to 10,000 characters).' })
  message: string;
}

export class UpdateContactDto {
  @IsBoolean()
  replied: boolean;
}

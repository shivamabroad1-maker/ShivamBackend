import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;

export class CreateEnquiryDto {
  @Transform(trim)
  @IsString()
  @Length(2, 255, { message: 'Full name must be between 2 and 255 characters.' })
  @Matches(/^(?=.*\p{L})[\p{L}\p{M} .’'-]+$/u, { message: 'Use letters, spaces, apostrophes, periods or hyphens for your name.' })
  name: string;

  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  @MaxLength(255)
  email: string;

  @Transform(trim)
  @IsString()
  @MaxLength(50)
  @Matches(/^(?=(?:\D*\d){7,15}\D*$)\+?\d[\d ().-]*$/, { message: 'Enter a valid phone number with 7–15 digits.' })
  phone: string;

  @IsIn(['UK', 'Germany', 'Ireland'], { message: 'Please select your study destination.' })
  preferredCountry: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  preferredCollege?: string;
}

export class UpdateEnquiryDto {
  @IsIn(['New', 'In Progress', 'Replied'])
  status: string;
}

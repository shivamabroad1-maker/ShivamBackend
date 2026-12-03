import { IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterStudentDto {
  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  @MinLength(2)
  @MaxLength(255)
  @Matches(/^[\p{L}\p{M} .’'-]+$/u, { message: 'Full name contains invalid characters' })
  fullName: string;

  @IsEmail({}, { message: 'A valid email address is required' })
  @MaxLength(255)
  email: string;

  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  @Matches(/^\+?[0-9\s().-]{10,20}$/, { message: 'Enter a valid phone number' })
  phone: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @MaxLength(128)
  password: string;

  @IsString()
  @IsOptional()
  preferredCountry?: string;

  @IsString()
  @IsOptional()
  preferredCourse?: string;

  @IsString()
  @IsOptional()
  preferredCollege?: string;
}

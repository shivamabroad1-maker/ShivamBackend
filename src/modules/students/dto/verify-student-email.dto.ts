import { IsEmail, IsString, Matches, MaxLength } from 'class-validator';

export class VerifyStudentEmailDto {
  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'Enter the 6-digit verification code' })
  code: string;
}

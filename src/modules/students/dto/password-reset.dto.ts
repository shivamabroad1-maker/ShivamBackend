import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RequestPasswordResetDto {
  @IsEmail()
  @MaxLength(255)
  email: string;
}

export class ResetPasswordDto extends RequestPasswordResetDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Enter the 6-digit verification code' })
  code: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @MaxLength(128)
  newPassword: string;
}

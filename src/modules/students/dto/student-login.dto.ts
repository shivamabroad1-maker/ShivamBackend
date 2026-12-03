import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class StudentLoginDto {
  @IsString()
  @IsNotEmpty({ message: 'Email or Mobile number is required' })
  @MaxLength(255)
  identifier: string;

  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(1)
  @MaxLength(128)
  password: string;
}

import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'john.doe@student.ztu.edu.ua' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'John' })
  @IsString()
  @IsNotEmpty()
  firstName: string;

  @ApiProperty({ example: 'Doe' })
  @IsString()
  @IsNotEmpty()
  lastName: string;

  @ApiProperty({ example: 'StrongPassword123!' })
  @IsString()
  @MinLength(8, { message: 'Пароль повинен містити щонайменше 8 символів' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).*$/, { 
    message: 'Пароль повинен містити велику та малу літеру, а також цифру' 
  })
  password: string;
}

export class LoginDto {
  @ApiProperty({ example: 'john.doe@student.ztu.edu.ua' })
  @IsEmail()
  @MaxLength(255)
  email: string;

  @ApiProperty({ example: 'StrongPassword123!' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password: string;

  @ApiProperty({ description: 'Google reCAPTCHA response token' })
  @IsString()
  @IsNotEmpty()
  recaptchaToken: string;
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}

import { IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString() @MaxLength(200) name!: string;
  @IsString() @MaxLength(254) email!: string;
  @IsString() @MaxLength(200) password!: string;
}

export class LoginDto {
  @IsString() @MaxLength(254) email!: string;
  @IsString() @MinLength(1) @MaxLength(200) password!: string;
}

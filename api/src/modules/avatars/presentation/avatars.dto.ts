import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class UpdateAvatarDto {
  @IsString() @MaxLength(64) body!: string;
  @IsString() @MaxLength(64) hair!: string;
  @IsString() @MaxLength(16) hairColor!: string;
  @IsString() @MaxLength(64) outfit!: string;
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  accessories!: string[];
  @IsString() @MaxLength(64) frame!: string;
  @IsOptional() @IsString() @MaxLength(64) face?: string;
  @ValidateIf((_o, v) => v !== null) @IsOptional() @IsString() @MaxLength(64) marking?:
    string | null;
  @ValidateIf((_o, v) => v !== null) @IsOptional() @IsString() @MaxLength(64) headwear?:
    string | null;
  @ValidateIf((_o, v) => v !== null) @IsOptional() @IsString() @MaxLength(64) cape?: string | null;
  @IsOptional() @IsString() @MaxLength(32) eyeColor?: string;
  @IsOptional() @IsString() @MaxLength(32) clothColor?: string;
}

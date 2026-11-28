import { ArrayMaxSize, IsArray, IsString, MaxLength } from 'class-validator';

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
}

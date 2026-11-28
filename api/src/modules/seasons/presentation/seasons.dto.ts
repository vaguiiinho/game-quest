import {
  IsHexColor,
  IsInt,
  IsUUID,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

class SeasonRulesDto {
  @IsOptional() @IsInt() @Min(0) @Max(100) latePenaltyPercent?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) maxBonusPercent?: number;
  @ValidateIf((_o, v) => v !== null) @IsOptional() @IsInt() @Min(0) maxBonusXp?: number | null;
  @IsOptional() @IsInt() @Min(0) clanFullBonusXp?: number;
  @IsOptional() @IsInt() @Min(0) recognitionTokenXp?: number;
  @IsOptional() @IsString() @MaxLength(64) timezone?: string;
}

export class CreateSeasonDto extends SeasonRulesDto {
  @IsString() @MaxLength(200) name!: string;
  @IsISO8601() startsAt!: string;
  @IsISO8601() endsAt!: string;
}

export class UpdateSeasonDto extends SeasonRulesDto {
  @IsOptional() @IsString() @MaxLength(200) name?: string;
  @IsOptional() @IsISO8601() startsAt?: string;
  @IsOptional() @IsISO8601() endsAt?: string;
}

export class CreateClanDto {
  @IsString() @MaxLength(100) name!: string;
  @IsHexColor() colorHex!: string;
  @IsOptional() @IsString() @MaxLength(300) crestKey?: string;
}

export class UpdateClanDto {
  @IsOptional() @IsString() @MaxLength(100) name?: string;
  @IsOptional() @IsHexColor() colorHex?: string;
  @ValidateIf((_o, v) => v !== null) @IsOptional() @IsString() @MaxLength(300) crestKey?:
    string | null;
}

export class EnrollMemberDto {
  @IsUUID('4') clanId!: string;
  @IsString() @MaxLength(254) participantEmail!: string;
}

export class CrestUploadDto {
  @IsString() @MaxLength(100) contentType!: string;
  @IsInt() @Min(1) size!: number;
}

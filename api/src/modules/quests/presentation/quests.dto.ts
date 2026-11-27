import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ArrayMaxSize,
} from 'class-validator';

const SCOPES = ['INDIVIDUAL_GLOBAL', 'CLAN_COLLECTIVE'];

export class CreateQuestDto {
  @IsIn(SCOPES) scope!: string;
  @IsString() @MaxLength(300) title!: string;
  @IsString() @MaxLength(10000) description!: string;
  @IsInt() @Min(1) @Max(1_000_000) baseXp!: number;
  @IsISO8601() deadline!: string;
  @IsBoolean() allowLate!: boolean;
  @IsBoolean() requiresEvidence!: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(100) maxBonusPercent?: number;
  @IsOptional() @IsInt() @Min(0) maxBonusXp?: number;
}

export class UpdateQuestDto {
  @IsOptional() @IsIn(SCOPES) scope?: string;
  @IsOptional() @IsString() @MaxLength(300) title?: string;
  @IsOptional() @IsString() @MaxLength(10000) description?: string;
  @IsOptional() @IsInt() @Min(1) @Max(1_000_000) baseXp?: number;
  @IsOptional() @IsISO8601() deadline?: string;
  @IsOptional() @IsBoolean() allowLate?: boolean;
  @IsOptional() @IsBoolean() requiresEvidence?: boolean;
  @ValidateIf((_o, v) => v !== null) @IsOptional() @IsInt() @Min(0) @Max(100) maxBonusPercent?:
    number | null;
  @ValidateIf((_o, v) => v !== null) @IsOptional() @IsInt() @Min(0) maxBonusXp?: number | null;
}

export class ListQuestsQuery {
  @IsOptional() @IsIn(SCOPES) scope?: string;
}

export class EvidenceUploadDto {
  @IsString() @MaxLength(100) contentType!: string;
  @IsInt() @Min(1) size!: number;
}

export class SubmitQuestDto {
  @IsOptional() @IsString() @MaxLength(10000) text?: string;
  @IsString({ each: true }) @ArrayMaxSize(50) evidenceKeys!: string[];
}

import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ApproveSubmissionDto {
  @IsOptional() @IsInt() @Min(0) @Max(1_000_000) bonusXp?: number;
  @IsOptional() @IsString() @MaxLength(2000) bonusJustification?: string;
  @IsOptional() @IsString() @MaxLength(2000) feedback?: string;
}

export class RejectSubmissionDto {
  @IsString() @MaxLength(2000) feedback!: string;
}

export class IssueCardDto {
  @IsUUID('4') memberId!: string;
  @IsIn(['YELLOW', 'RED']) type!: 'YELLOW' | 'RED';
  @IsString() @MaxLength(2000) reason!: string;
  @IsOptional() @IsISO8601() suspendedUntil?: string;
}

export class PendingQuery {
  @IsOptional() @IsIn(['INDIVIDUAL_GLOBAL', 'CLAN_COLLECTIVE']) scope?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

export class CardsQuery {
  @IsOptional() @IsUUID('4') memberId?: string;
}

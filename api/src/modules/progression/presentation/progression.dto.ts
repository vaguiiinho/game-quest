import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class LedgerQueryDto {
  @IsOptional() @IsUUID('4') memberId?: string;
  @IsOptional() @IsUUID('4') clanId?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

export class AdjustXpDto {
  @IsIn(['MEMBER', 'CLAN']) target!: string;
  @IsUUID('4') targetId!: string;
  @IsInt() @Min(-1_000_000) @Max(1_000_000) delta!: number;
  @IsString() @MaxLength(2000) reason!: string;
}

export class RecognitionTokenDto {
  @IsUUID('4') targetMemberId!: string;
  @IsString() @MaxLength(2000) reason!: string;
}

export class AssignLeaderDto {
  @IsUUID('4') memberId!: string;
}

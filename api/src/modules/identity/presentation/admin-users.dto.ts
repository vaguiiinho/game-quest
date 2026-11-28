import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class ListUsersQueryDto {
  @IsOptional() @IsIn(['PENDING_APPROVAL', 'ACTIVE', 'DEACTIVATED']) status?: string;
  @IsOptional() @IsIn(['ADMIN', 'ORGANIZER', 'PARTICIPANT']) role?: string;
  @IsOptional() @IsString() @MaxLength(80) q?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (value === undefined ? undefined : Number(value)))
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

/** `role` e validado no dominio (`AssignableRole`): `ADMIN`/desconhecido => 422 `INVALID_ROLE`. */
export class ChangeUserRoleDto {
  @IsString() @MaxLength(32) role!: string;
}

import { IsString, IsOptional, IsBoolean, IsUrl, MaxLength, ValidateIf } from 'class-validator';

export class UpdateProfileDto {
  @IsString()
  @IsOptional()
  @MaxLength(120)
  first_last_name?: string;

  @ValidateIf((o) => o.avatar_url !== null && o.avatar_url !== '')
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @IsOptional()
  avatar_url?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(300)
  bio?: string;

  @IsBoolean()
  @IsOptional()
  is_private?: boolean;
}

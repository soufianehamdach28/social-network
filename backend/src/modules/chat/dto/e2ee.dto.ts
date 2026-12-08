import {
  IsString,
  IsNotEmpty,
  MaxLength,
  IsOptional,
  IsBoolean,
  IsInt,
  Min,
  Max,
} from 'class-validator';

export class PublishPublicKeyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  public_key_jwk: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  key_fingerprint: string;

  @IsOptional()
  @IsBoolean()
  clear_backup?: boolean;
}

export class SaveKeyBackupDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  public_key_jwk: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  key_fingerprint: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(8000)
  encrypted_private_key: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  backup_salt: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  backup_iv: string;

  @IsInt()
  @Min(100000)
  @Max(1000000)
  backup_iterations: number;
}

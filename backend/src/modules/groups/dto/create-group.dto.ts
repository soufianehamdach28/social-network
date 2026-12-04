import { IsString, IsNotEmpty, MaxLength, IsOptional } from 'class-validator';

export class CreateGroupDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @IsString()
  @MaxLength(2000)
  @IsOptional()
  description?: string;
}

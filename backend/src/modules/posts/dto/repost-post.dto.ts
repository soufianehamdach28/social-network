import { IsString, MaxLength, IsOptional, IsIn } from 'class-validator';

export class RepostPostDto {
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  content?: string;

  @IsString()
  @IsOptional()
  @IsIn(['public', 'private', 'friends'])
  privacy?: string;
}

import { IsString, IsOptional, IsIn, IsUrl } from 'class-validator';

export class UpdatePostDto {
  @IsString()
  @IsOptional()
  content?: string;

  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @IsOptional()
  image_url?: string;

  @IsString()
  @IsOptional()
  @IsIn(['public', 'private', 'friends'])
  privacy?: string;
}

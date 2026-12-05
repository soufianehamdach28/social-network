import { IsString, MaxLength, IsOptional, IsIn, IsUrl } from 'class-validator';

export class CreatePostDto {
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  content?: string;

  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @IsOptional()
  image_url?: string;

  @IsString()
  @IsOptional()
  @IsIn(['public', 'private', 'friends'])
  privacy?: string;
}

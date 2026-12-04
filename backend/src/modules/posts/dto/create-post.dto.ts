import { IsString, IsNotEmpty, MaxLength, IsOptional, IsIn, IsUrl } from 'class-validator';

export class CreatePostDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  content: string;

  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @IsOptional()
  image_url?: string;

  @IsString()
  @IsOptional()
  @IsIn(['public', 'private', 'friends'])
  privacy?: string;
}

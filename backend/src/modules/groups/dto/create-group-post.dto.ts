import { IsString, IsOptional } from 'class-validator';

export class CreateGroupPostDto {
  @IsString()
  content: string;

  @IsString()
  @IsOptional()
  image_url?: string;
}

import { IsString, IsOptional, IsBoolean, IsArray } from 'class-validator';

export class CreateConversationDto {
  @IsArray()
  @IsString({ each: true })
  participant_ids: string[];

  @IsBoolean()
  @IsOptional()
  is_group?: boolean;

  @IsString()
  @IsOptional()
  title?: string;
}

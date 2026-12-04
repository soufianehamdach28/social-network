import {
  IsString,
  IsOptional,
  IsBoolean,
  IsArray,
  ArrayMinSize,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CreateConversationDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  participant_ids: string[];

  @IsBoolean()
  @IsOptional()
  is_group?: boolean;

  @IsString()
  @MaxLength(255)
  @IsOptional()
  title?: string;
}

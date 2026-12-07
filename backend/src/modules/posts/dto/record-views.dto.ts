import { IsArray, ArrayMinSize, ArrayMaxSize, IsUUID } from 'class-validator';

export class RecordViewsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @IsUUID(undefined, { each: true })
  post_ids: string[];
}

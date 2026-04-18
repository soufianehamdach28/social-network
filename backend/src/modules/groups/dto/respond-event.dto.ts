import { IsString, IsIn } from 'class-validator';

export class RespondEventDto {
  @IsString()
  @IsIn(['going', 'not_going', 'maybe'])
  response: string;
}

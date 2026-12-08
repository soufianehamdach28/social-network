import { IsIn, IsInt, ValidateIf } from 'class-validator';

export const ALLOWED_DISAPPEARING_DURATIONS = [0, 60, 300, 3600, 86400, 604800] as const;

export class UpdateDisappearingDto {
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsInt()
  @IsIn(ALLOWED_DISAPPEARING_DURATIONS, {
    message: 'Duration must be Off (0/null), 1m (60), 5m (300), 1h (3600), 24h (86400), or 7d (604800)',
  })
  duration_seconds: number | null;
}

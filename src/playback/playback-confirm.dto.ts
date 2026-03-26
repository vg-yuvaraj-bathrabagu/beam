import { IsString, IsNumber, IsISO8601, IsPositive } from 'class-validator';

export class PlaybackConfirmDto {
  @IsString()
  auction_id!: string;

  @IsString()
  screen_id!: string;

  @IsISO8601()
  played_at!: string;

  @IsNumber()
  @IsPositive()
  duration_seconds!: number;

  @IsNumber()
  @IsPositive()
  impression_multiplier!: number;
}

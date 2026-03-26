import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ScheduleModule } from '@nestjs/schedule';
import { PlaybackService } from './playback.service';
import { BurlRetryService } from './burl-retry.service';
import { PlaybackController } from './playback.controller';

@Module({
  imports: [HttpModule, ScheduleModule.forRoot()],
  controllers: [PlaybackController],
  providers: [PlaybackService, BurlRetryService],
  exports: [PlaybackService],
})
export class PlaybackModule {}

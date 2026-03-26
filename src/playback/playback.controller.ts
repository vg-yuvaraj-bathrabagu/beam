import { Controller, Post, Body } from '@nestjs/common';
import { PlaybackService } from './playback.service';
import { PlaybackConfirmDto } from './playback-confirm.dto';

@Controller('v1')
export class PlaybackController {
  constructor(private readonly playbackService: PlaybackService) {}

  @Post('playback-confirm')
  async confirm(@Body() dto: PlaybackConfirmDto) {
    return this.playbackService.confirmPlayback(dto);
  }
}

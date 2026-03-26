import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';

export interface PlaybackConfirmInput {
  auction_id: string;
  screen_id: string;
  played_at: string;
  duration_seconds: number;
  impression_multiplier: number;
}

@Injectable()
export class PlaybackService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async confirmPlayback(dto: PlaybackConfirmInput): Promise<{ success: true }> {
    const auctionResult = await this.prisma.auctionResult.findUnique({
      where: { id: dto.auction_id },
      include: { request: true },
    });

    if (!auctionResult) {
      throw new NotFoundException(`Auction result not found: ${dto.auction_id}`);
    }

    if (auctionResult.status === 'played') {
      return { success: true };
    }

    const expiryHours = this.configService.get<number>('playback.expiryHours') ?? 48;
    const ageMs = Date.now() - new Date(auctionResult.createdAt).getTime();
    if (ageMs > expiryHours * 60 * 60 * 1000) {
      throw new BadRequestException('Auction expired');
    }

    const burlUrl = this.substituteMacros(
      auctionResult.burl ?? '',
      auctionResult.clearingPrice,
      dto.impression_multiplier,
    );

    let burlSuccess = false;
    try {
      await firstValueFrom(this.httpService.get(burlUrl, { timeout: 5000 }));
      burlSuccess = true;
    } catch {
      burlSuccess = false;
    }

    const now = new Date();

    if (burlSuccess) {
      await this.prisma.playbackEvent.create({
        data: {
          auctionResultId: auctionResult.id,
          screenId: dto.screen_id,
          playedAt: new Date(dto.played_at),
          durationSeconds: dto.duration_seconds,
          impressionMultiplier: dto.impression_multiplier,
          burlFiredAt: now,
          burlRetryCount: 0,
          status: 'confirmed',
        },
      });

      await this.prisma.auctionResult.update({
        where: { id: auctionResult.id },
        data: { status: 'played' },
      });
    } else {
      await this.prisma.playbackEvent.create({
        data: {
          auctionResultId: auctionResult.id,
          screenId: dto.screen_id,
          playedAt: new Date(dto.played_at),
          durationSeconds: dto.duration_seconds,
          impressionMultiplier: dto.impression_multiplier,
          burlFiredAt: null,
          burlRetryCount: 0,
          status: 'burl_failed',
        },
      });

      await this.prisma.auctionResult.update({
        where: { id: auctionResult.id },
        data: { status: 'burl_failed' },
      });
    }

    return { success: true };
  }

  substituteMacros(url: string, price: number | { toString(): string } | null, multiplier: number | { toString(): string }): string {
    return url
      .replace('${AUCTION_PRICE}', String(price))
      .replace('${AUCTION_MULTIPLIER}', String(multiplier));
  }
}

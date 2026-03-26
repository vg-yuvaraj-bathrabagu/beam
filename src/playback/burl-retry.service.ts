import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';
import { PlaybackService } from './playback.service';

function extractHttpStatus(error: unknown): number | null {
  if (!(error instanceof Object) || !('response' in error)) return null;
  const { response } = error as { response: unknown };
  if (!(response instanceof Object) || !('status' in response)) return null;
  const { status } = response as { status: unknown };
  return typeof status === 'number' ? status : null;
}

function extractErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

@Injectable()
export class BurlRetryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly playbackService: PlaybackService,
  ) {}

  @Cron('*/15 * * * *')
  async handleBurlRetry(): Promise<void> {
    const maxRetries = this.configService.get<number>('playback.burlMaxRetries') ?? 3;

    const failedEvents = await this.prisma.playbackEvent.findMany({
      where: {
        status: 'burl_failed',
        burlRetryCount: { lt: maxRetries },
      },
      include: {
        auctionResult: { include: { request: true } },
      },
    });

    for (const event of failedEvents) {
      const burlUrl = this.playbackService.substituteMacros(
        event.auctionResult.burl ?? '',
        event.auctionResult.clearingPrice,
        event.impressionMultiplier,
      );

      const attemptNumber = event.burlRetryCount + 1;

      try {
        const response = await firstValueFrom(
          this.httpService.get(burlUrl, { timeout: 5000 }),
        );

        await this.prisma.playbackEvent.update({
          where: { id: event.id },
          data: {
            status: 'confirmed',
            burlFiredAt: new Date(),
            burlRetryCount: attemptNumber,
          },
        });

        await this.prisma.auctionResult.update({
          where: { id: event.auctionResultId },
          data: { status: 'played' },
        });

        await this.prisma.burlRetryLog.create({
          data: {
            playbackEventId: event.id,
            attemptNumber,
            httpStatus: response.status,
            errorMessage: null,
            attemptedAt: new Date(),
          },
        });
      } catch (error: unknown) {
        const httpStatus = extractHttpStatus(error);
        const errorMessage = extractErrorMessage(error);
        const isExhausted = attemptNumber >= maxRetries;
        const newStatus = isExhausted ? 'burl_exhausted' : 'burl_failed';

        await this.prisma.playbackEvent.update({
          where: { id: event.id },
          data: {
            status: newStatus,
            burlRetryCount: attemptNumber,
          },
        });

        if (isExhausted) {
          await this.prisma.auctionResult.update({
            where: { id: event.auctionResultId },
            data: { status: 'burl_exhausted' },
          });
        }

        await this.prisma.burlRetryLog.create({
          data: {
            playbackEventId: event.id,
            attemptNumber,
            httpStatus,
            errorMessage,
            attemptedAt: new Date(),
          },
        });
      }
    }
  }
}

import { Injectable } from '@nestjs/common';
import type { InputJsonValue } from '@prisma/client/runtime/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async logBidRequest(data: {
    id: string;
    screenId: string;
    floorPrice: number;
    floorCurrency: string;
    impressionMultiplier: number;
    venueType?: string;
    requestPayload: InputJsonValue;
  }) {
    return this.prisma.bidRequest.create({ data });
  }

  async logBidResponses(requestId: string, responses: Array<{
    bidder: string;
    bidPrice: number;
    currency?: string;
    creativeId?: string;
    creativeUrl?: string;
    dealId?: string;
  }>) {
    if (responses.length === 0) return;
    return this.prisma.bidResponse.createMany({
      data: responses.map((r) => ({ ...r, requestId })),
    });
  }

  async logAuctionResult(data: {
    requestId: string;
    winningBidId?: string;
    clearingPrice?: number;
    currency?: string;
    creativeUrl?: string;
    nurl?: string;
    burl?: string;
    status: string;
  }) {
    return this.prisma.auctionResult.create({ data });
  }

  async logPlaybackEvent(data: {
    auctionResultId: string;
    screenId: string;
    playedAt: Date;
    durationSeconds?: number;
    impressionMultiplier: number;
    burlFiredAt?: Date;
    status?: string;
  }) {
    return this.prisma.playbackEvent.create({ data });
  }

  async logBurlRetryAttempt(data: {
    playbackEventId: string;
    attemptNumber: number;
    httpStatus?: number;
    errorMessage?: string;
  }) {
    return this.prisma.burlRetryLog.create({ data });
  }
}

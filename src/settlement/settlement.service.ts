import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

export interface ScreenSettlement {
  screenId: string;
  totalImpressions: number;
  totalRevenueUsd: number;
  totalRevenueInr: number;
  exchangeRate: number;
  currency: string;
  bidswitchFee: number;
  dexwoxFee: number;
  pickadspacePayout: number;
}

export interface Anomaly {
  type: string;
  count: number;
  description: string;
}

export interface SettlementReport {
  dryRun: boolean;
  periodStart: Date;
  periodEnd: Date;
  screens: ScreenSettlement[];
  anomalies: Anomaly[];
}

@Injectable()
export class SettlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async runSettlement(
    periodStart: Date,
    periodEnd: Date,
    options?: { dryRun?: boolean; exchangeRate?: number },
  ): Promise<SettlementReport> {
    const dryRun = options?.dryRun ?? false;
    const exchangeRate = options?.exchangeRate ?? 1;

    // Get all unique screenIds with playback events in the period
    const screenGroups = await this.prisma.playbackEvent.groupBy({
      by: ['screenId'],
      where: {
        playedAt: { gte: periodStart, lte: periodEnd },
      },
    });

    const screens: ScreenSettlement[] = [];

    for (const group of screenGroups) {
      const screenCalc = await this.calculateScreenSettlement(
        group.screenId,
        periodStart,
        periodEnd,
        exchangeRate,
      );
      screens.push(screenCalc);

      if (!dryRun) {
        const exchangeRateDate = new Date();
        await this.prisma.settlement.upsert({
          where: {
            periodStart_periodEnd_screenId: {
              periodStart,
              periodEnd,
              screenId: group.screenId,
            },
          },
          create: {
            periodStart,
            periodEnd,
            screenId: group.screenId,
            totalImpressions: screenCalc.totalImpressions,
            totalRevenueUsd: screenCalc.totalRevenueUsd,
            totalRevenueInr: screenCalc.totalRevenueInr,
            exchangeRate: screenCalc.exchangeRate,
            exchangeRateDate,
            currency: screenCalc.currency,
            bidswitchFee: screenCalc.bidswitchFee,
            dexwoxFee: screenCalc.dexwoxFee,
            pickadspacePayout: screenCalc.pickadspacePayout,
            reconciliationStatus: 'pending',
          },
          update: {
            totalImpressions: screenCalc.totalImpressions,
            totalRevenueUsd: screenCalc.totalRevenueUsd,
            totalRevenueInr: screenCalc.totalRevenueInr,
            exchangeRate: screenCalc.exchangeRate,
            exchangeRateDate,
            currency: screenCalc.currency,
            bidswitchFee: screenCalc.bidswitchFee,
            dexwoxFee: screenCalc.dexwoxFee,
            pickadspacePayout: screenCalc.pickadspacePayout,
          },
        });
      }
    }

    const anomalies = await this.detectAnomalies(periodStart, periodEnd);

    return {
      dryRun,
      periodStart,
      periodEnd,
      screens,
      anomalies,
    };
  }

  async calculateScreenSettlement(
    screenId: string,
    periodStart: Date,
    periodEnd: Date,
    exchangeRate: number,
  ): Promise<ScreenSettlement> {
    const playbacks = await this.prisma.playbackEvent.findMany({
      where: {
        screenId,
        playedAt: { gte: periodStart, lte: periodEnd },
        status: 'confirmed',
      },
      include: { auctionResult: true },
    });

    let totalRevenueUsd = 0;
    for (const pb of playbacks) {
      const price = Number(pb.auctionResult.clearingPrice);
      const mult = Number(pb.impressionMultiplier);
      totalRevenueUsd += (price / 1000) * mult;
    }

    const bidswitchFeeRate =
      this.configService.get<number>('fees.bidswitch') ?? 0.08;
    const dexwoxFeeRate =
      this.configService.get<number>('fees.dexwox') ?? 0.10;
    const bidswitchFee = totalRevenueUsd * bidswitchFeeRate;
    const dexwoxFee = totalRevenueUsd * dexwoxFeeRate;
    const pickadspacePayout = totalRevenueUsd - bidswitchFee - dexwoxFee;

    const totalRevenueInr = totalRevenueUsd * exchangeRate;

    return {
      screenId,
      totalImpressions: playbacks.length,
      totalRevenueUsd,
      totalRevenueInr,
      exchangeRate,
      currency: 'USD',
      bidswitchFee,
      dexwoxFee,
      pickadspacePayout,
    };
  }

  async detectAnomalies(
    periodStart: Date,
    periodEnd: Date,
  ): Promise<Anomaly[]> {
    const burlExhaustedCount = await this.prisma.playbackEvent.count({
      where: {
        status: 'burl_exhausted',
        playedAt: { gte: periodStart, lte: periodEnd },
      },
    });

    const anomalies: Anomaly[] = [];

    if (burlExhaustedCount > 0) {
      anomalies.push({
        type: 'burl_exhausted',
        count: burlExhaustedCount,
        description: `${burlExhaustedCount} playback event(s) had exhausted BURL retries and were excluded from revenue calculation`,
      });
    }

    return anomalies;
  }
}

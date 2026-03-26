import 'reflect-metadata';

jest.mock('../../../src/prisma/prisma.service', () => ({
  PrismaService: jest.fn().mockImplementation(() => ({})),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SettlementService } from '../../../src/settlement/settlement.service';
import { PrismaService } from '../../../src/prisma/prisma.service';

describe('SettlementService', () => {
  let service: SettlementService;
  let mockPrisma: any;
  let mockConfigService: any;

  const periodStart = new Date('2026-02-01T00:00:00Z');
  const periodEnd = new Date('2026-02-28T23:59:59Z');

  beforeEach(async () => {
    mockPrisma = {
      playbackEvent: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      settlement: {
        upsert: jest.fn().mockResolvedValue({ id: 'settlement-1' }),
      },
    };

    mockConfigService = {
      get: jest.fn((key: string) => {
        const config: Record<string, any> = {
          'fees.bidswitch': 0.08,
          'fees.dexwox': 0.10,
          'settlement.cronSchedule': '0 2 1 * *',
        };
        return config[key];
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettlementService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<SettlementService>(SettlementService);
  });

  it('should calculate CPM revenue: (clearingPrice / 1000) × impressionMultiplier per play', async () => {
    mockPrisma.playbackEvent.findMany.mockResolvedValue([
      {
        id: 'pb-1',
        screenId: 'screen-1',
        impressionMultiplier: 14.2,
        status: 'confirmed',
        auctionResult: { clearingPrice: 2.50, currency: 'USD' },
      },
    ]);
    mockPrisma.playbackEvent.groupBy.mockResolvedValue([
      { screenId: 'screen-1' },
    ]);

    const report = await service.runSettlement(periodStart, periodEnd, {
      dryRun: true,
      exchangeRate: 83.5,
    });

    const screen = report.screens[0];
    // (2.50 / 1000) * 14.2 = 0.0355
    expect(screen.totalRevenueUsd).toBeCloseTo(0.0355, 4);
  });

  it('should calculate fees on gross: BidSwitch 8% + DexDOOH 10%', async () => {
    // Create playback events that sum to $100 revenue
    // (clearingPrice / 1000) * impressionMultiplier = 100
    // price=10, multiplier=10000 → (10/1000)*10000 = 100
    mockPrisma.playbackEvent.findMany.mockResolvedValue([
      {
        id: 'pb-1',
        screenId: 'screen-1',
        impressionMultiplier: 10000,
        status: 'confirmed',
        auctionResult: { clearingPrice: 10, currency: 'USD' },
      },
    ]);
    mockPrisma.playbackEvent.groupBy.mockResolvedValue([
      { screenId: 'screen-1' },
    ]);

    const report = await service.runSettlement(periodStart, periodEnd, {
      dryRun: true,
      exchangeRate: 83.5,
    });

    const screen = report.screens[0];
    expect(screen.totalRevenueUsd).toBeCloseTo(100, 2);
    expect(screen.bidswitchFee).toBeCloseTo(8, 2);
    expect(screen.dexwoxFee).toBeCloseTo(10, 2);
    expect(screen.pickadspacePayout).toBeCloseTo(82, 2);
  });

  it('should calculate dual currency: totalRevenueInr = totalRevenueUsd × exchangeRate', async () => {
    mockPrisma.playbackEvent.findMany.mockResolvedValue([
      {
        id: 'pb-1',
        screenId: 'screen-1',
        impressionMultiplier: 10000,
        status: 'confirmed',
        auctionResult: { clearingPrice: 10, currency: 'USD' },
      },
    ]);
    mockPrisma.playbackEvent.groupBy.mockResolvedValue([
      { screenId: 'screen-1' },
    ]);

    const report = await service.runSettlement(periodStart, periodEnd, {
      dryRun: true,
      exchangeRate: 83.5,
    });

    const screen = report.screens[0];
    expect(screen.totalRevenueUsd).toBeCloseTo(100, 2);
    expect(screen.totalRevenueInr).toBeCloseTo(8350, 2);
    expect(screen.exchangeRate).toBe(83.5);
  });

  it('should exclude burl_exhausted playback events from revenue calculation', async () => {
    // Only confirmed events should be included; burl_exhausted is excluded
    // by the query filter (status = 'confirmed')
    mockPrisma.playbackEvent.findMany.mockResolvedValue([
      {
        id: 'pb-1',
        screenId: 'screen-1',
        impressionMultiplier: 14.2,
        status: 'confirmed',
        auctionResult: { clearingPrice: 2.50, currency: 'USD' },
      },
      // Note: burl_exhausted events are NOT returned by findMany because
      // the query filters status = 'confirmed'
    ]);
    mockPrisma.playbackEvent.groupBy.mockResolvedValue([
      { screenId: 'screen-1' },
    ]);

    const report = await service.runSettlement(periodStart, periodEnd, {
      dryRun: true,
      exchangeRate: 83.5,
    });

    const screen = report.screens[0];
    // Only 1 confirmed event, revenue = (2.50/1000)*14.2 = 0.0355
    expect(screen.totalRevenueUsd).toBeCloseTo(0.0355, 4);
    expect(screen.totalImpressions).toBe(1);

    // Verify the query filter includes status: 'confirmed'
    expect(mockPrisma.playbackEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'confirmed',
        }),
      }),
    );
  });

  it('should be idempotent: upserts by (periodStart, periodEnd, screenId)', async () => {
    mockPrisma.playbackEvent.findMany.mockResolvedValue([
      {
        id: 'pb-1',
        screenId: 'screen-1',
        impressionMultiplier: 14.2,
        status: 'confirmed',
        auctionResult: { clearingPrice: 2.50, currency: 'USD' },
      },
    ]);
    mockPrisma.playbackEvent.groupBy.mockResolvedValue([
      { screenId: 'screen-1' },
    ]);

    // Run settlement (not dry run) to trigger upsert
    await service.runSettlement(periodStart, periodEnd, {
      exchangeRate: 83.5,
    });

    expect(mockPrisma.settlement.upsert).toHaveBeenCalledTimes(1);
    expect(mockPrisma.settlement.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          periodStart_periodEnd_screenId: {
            periodStart,
            periodEnd,
            screenId: 'screen-1',
          },
        }),
        create: expect.objectContaining({
          screenId: 'screen-1',
          periodStart,
          periodEnd,
        }),
        update: expect.objectContaining({
          totalRevenueUsd: expect.any(Number),
        }),
      }),
    );
  });
});

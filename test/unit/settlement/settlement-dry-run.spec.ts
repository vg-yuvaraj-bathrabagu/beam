import 'reflect-metadata';

jest.mock('../../../src/prisma/prisma.service', () => ({
  PrismaService: jest.fn().mockImplementation(() => ({})),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SettlementService } from '../../../src/settlement/settlement.service';
import { PrismaService } from '../../../src/prisma/prisma.service';

describe('SettlementService - Dry Run', () => {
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

  it('should produce JSON report with per-screen breakdown in dry run', async () => {
    mockPrisma.playbackEvent.findMany.mockResolvedValue([
      {
        id: 'pb-1',
        screenId: 'screen-1',
        impressionMultiplier: 14.2,
        status: 'confirmed',
        auctionResult: { clearingPrice: 2.50, currency: 'USD' },
      },
      {
        id: 'pb-2',
        screenId: 'screen-1',
        impressionMultiplier: 10.0,
        status: 'confirmed',
        auctionResult: { clearingPrice: 3.00, currency: 'USD' },
      },
    ]);
    mockPrisma.playbackEvent.groupBy.mockResolvedValue([
      { screenId: 'screen-1' },
    ]);

    const report = await service.runSettlement(periodStart, periodEnd, {
      dryRun: true,
      exchangeRate: 83.5,
    });

    // Report should have structured JSON with per-screen breakdown
    expect(report).toBeDefined();
    expect(report.dryRun).toBe(true);
    expect(report.periodStart).toEqual(periodStart);
    expect(report.periodEnd).toEqual(periodEnd);
    expect(report.screens).toHaveLength(1);

    const screen = report.screens[0];
    expect(screen.screenId).toBe('screen-1');
    expect(screen.totalImpressions).toBe(2);
    expect(screen.totalRevenueUsd).toBeGreaterThan(0);
    expect(screen.totalRevenueInr).toBeGreaterThan(0);
    expect(screen.bidswitchFee).toBeGreaterThan(0);
    expect(screen.dexwoxFee).toBeGreaterThan(0);
    expect(screen.pickadspacePayout).toBeGreaterThan(0);
  });

  it('should NOT write to settlements table in dry run (prisma.settlement.upsert not called)', async () => {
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

    await service.runSettlement(periodStart, periodEnd, {
      dryRun: true,
      exchangeRate: 83.5,
    });

    expect(mockPrisma.settlement.upsert).not.toHaveBeenCalled();
  });
});

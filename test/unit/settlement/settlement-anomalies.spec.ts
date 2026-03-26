import 'reflect-metadata';

jest.mock('../../../src/prisma/prisma.service', () => ({
  PrismaService: jest.fn().mockImplementation(() => ({})),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SettlementService } from '../../../src/settlement/settlement.service';
import { PrismaService } from '../../../src/prisma/prisma.service';

describe('SettlementService - Anomaly Detection', () => {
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

  it('should flag burl_exhausted events with count in anomaly report', async () => {
    mockPrisma.playbackEvent.count.mockResolvedValue(5);

    const anomalies = await service.detectAnomalies(periodStart, periodEnd);

    expect(anomalies).toBeDefined();
    expect(anomalies).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'burl_exhausted',
          count: 5,
        }),
      ]),
    );

    // Verify the query filters by status and period
    expect(mockPrisma.playbackEvent.count).toHaveBeenCalledWith({
      where: {
        status: 'burl_exhausted',
        playedAt: { gte: periodStart, lte: periodEnd },
      },
    });
  });

  it('should report discrepancy count in anomaly report', async () => {
    mockPrisma.playbackEvent.count.mockResolvedValue(3);

    const anomalies = await service.detectAnomalies(periodStart, periodEnd);

    expect(anomalies).toBeDefined();
    const burlAnomaly = anomalies.find(
      (a: any) => a.type === 'burl_exhausted',
    );
    expect(burlAnomaly).toBeDefined();
    expect(burlAnomaly!.count).toBe(3);
    expect(burlAnomaly!.description).toBeDefined();
    expect(typeof burlAnomaly!.description).toBe('string');
  });
});

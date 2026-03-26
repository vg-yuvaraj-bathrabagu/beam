import 'reflect-metadata';

jest.mock('../../../src/prisma/prisma.service', () => ({
  PrismaService: jest.fn().mockImplementation(() => ({})),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { of, throwError } from 'rxjs';
import { BurlRetryService } from '../../../src/playback/burl-retry.service';
import { PlaybackService } from '../../../src/playback/playback.service';
import { PrismaService } from '../../../src/prisma/prisma.service';

describe('BurlRetryService', () => {
  let service: BurlRetryService;
  let mockPrisma: any;
  let mockHttpService: any;
  let mockConfigService: any;
  let mockPlaybackService: any;

  const failedPlaybackEvent = {
    id: 'pe-1',
    auctionResultId: 'result-1',
    screenId: 'screen-42',
    impressionMultiplier: 14.2,
    burlRetryCount: 0,
    status: 'burl_failed',
    auctionResult: {
      id: 'result-1',
      clearingPrice: 2.5,
      burl: 'http://mock:3001/mock/burl?price=${AUCTION_PRICE}&mult=${AUCTION_MULTIPLIER}',
      request: { imp: [{ qty: { multiplier: 14.2 } }] },
    },
  };

  beforeEach(async () => {
    mockPrisma = {
      playbackEvent: {
        findMany: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      auctionResult: {
        update: jest.fn().mockResolvedValue({}),
      },
      burlRetryLog: {
        create: jest.fn().mockResolvedValue({}),
      },
    };

    mockHttpService = {
      get: jest.fn(),
    };

    mockConfigService = {
      get: jest.fn((key: string) => {
        const config: Record<string, any> = {
          'playback.burlMaxRetries': 3,
        };
        return config[key];
      }),
    };

    mockPlaybackService = {
      substituteMacros: jest.fn(
        (url: string, price: number, multiplier: number) =>
          url
            .replace('${AUCTION_PRICE}', String(price))
            .replace('${AUCTION_MULTIPLIER}', String(multiplier)),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BurlRetryService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: HttpService, useValue: mockHttpService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: PlaybackService, useValue: mockPlaybackService },
      ],
    }).compile();

    service = module.get<BurlRetryService>(BurlRetryService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('handleBurlRetry', () => {
    it('should pick up playback events with status burl_failed and burlRetryCount < 3', async () => {
      mockPrisma.playbackEvent.findMany.mockResolvedValue([]);

      await service.handleBurlRetry();

      expect(mockPrisma.playbackEvent.findMany).toHaveBeenCalledWith({
        where: {
          status: 'burl_failed',
          burlRetryCount: { lt: 3 },
        },
        include: {
          auctionResult: { include: { request: true } },
        },
      });
    });

    it('should update status to confirmed and set burlFiredAt on successful retry', async () => {
      mockPrisma.playbackEvent.findMany.mockResolvedValue([{ ...failedPlaybackEvent }]);
      mockHttpService.get.mockReturnValue(of({ status: 200, data: '' }));

      await service.handleBurlRetry();

      expect(mockHttpService.get).toHaveBeenCalledWith(
        'http://mock:3001/mock/burl?price=2.5&mult=14.2',
        { timeout: 5000 },
      );
      expect(mockPrisma.playbackEvent.update).toHaveBeenCalledWith({
        where: { id: 'pe-1' },
        data: expect.objectContaining({
          status: 'confirmed',
          burlFiredAt: expect.any(Date),
          burlRetryCount: 1,
        }),
      });
      expect(mockPrisma.auctionResult.update).toHaveBeenCalledWith({
        where: { id: 'result-1' },
        data: { status: 'played' },
      });
      expect(mockPrisma.burlRetryLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          playbackEventId: 'pe-1',
          attemptNumber: 1,
          httpStatus: 200,
          errorMessage: null,
        }),
      });
    });

    it('should increment burlRetryCount and log on failed retry', async () => {
      mockPrisma.playbackEvent.findMany.mockResolvedValue([{ ...failedPlaybackEvent }]);
      const axiosError: any = new Error('Connection refused');
      axiosError.response = { status: 502 };
      mockHttpService.get.mockReturnValue(throwError(() => axiosError));

      await service.handleBurlRetry();

      expect(mockPrisma.playbackEvent.update).toHaveBeenCalledWith({
        where: { id: 'pe-1' },
        data: expect.objectContaining({
          status: 'burl_failed',
          burlRetryCount: 1,
        }),
      });
      expect(mockPrisma.burlRetryLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          playbackEventId: 'pe-1',
          attemptNumber: 1,
          httpStatus: 502,
          errorMessage: 'Connection refused',
        }),
      });
    });

    it('should set status to burl_exhausted after 3 failures', async () => {
      const exhaustedEvent = {
        ...failedPlaybackEvent,
        burlRetryCount: 2,
      };
      mockPrisma.playbackEvent.findMany.mockResolvedValue([exhaustedEvent]);
      const axiosError: any = new Error('Timeout');
      axiosError.response = { status: 504 };
      mockHttpService.get.mockReturnValue(throwError(() => axiosError));

      await service.handleBurlRetry();

      expect(mockPrisma.playbackEvent.update).toHaveBeenCalledWith({
        where: { id: 'pe-1' },
        data: expect.objectContaining({
          status: 'burl_exhausted',
          burlRetryCount: 3,
        }),
      });
      expect(mockPrisma.auctionResult.update).toHaveBeenCalledWith({
        where: { id: 'result-1' },
        data: { status: 'burl_exhausted' },
      });
    });
  });
});

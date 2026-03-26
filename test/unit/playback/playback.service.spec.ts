import 'reflect-metadata';

jest.mock('../../../src/prisma/prisma.service', () => ({
  PrismaService: jest.fn().mockImplementation(() => ({})),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { PlaybackService } from '../../../src/playback/playback.service';
import { PrismaService } from '../../../src/prisma/prisma.service';

describe('PlaybackService', () => {
  let service: PlaybackService;
  let mockPrisma: any;
  let mockHttpService: any;
  let mockConfigService: any;

  const validAuctionResult = {
    id: 'result-1',
    requestId: 'req-1',
    clearingPrice: 2.5,
    burl: 'http://mock:3001/mock/burl?price=${AUCTION_PRICE}&mult=${AUCTION_MULTIPLIER}',
    status: 'won',
    createdAt: new Date(),
    request: { imp: [{ qty: { multiplier: 14.2 } }] },
  };

  const confirmDto = {
    auction_id: 'result-1',
    screen_id: 'screen-42',
    played_at: new Date().toISOString(),
    duration_seconds: 15,
    impression_multiplier: 14.2,
  };

  beforeEach(async () => {
    mockPrisma = {
      auctionResult: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      playbackEvent: {
        create: jest.fn().mockResolvedValue({ id: 'pe-1' }),
      },
    };

    mockHttpService = {
      get: jest.fn(),
    };

    mockConfigService = {
      get: jest.fn((key: string) => {
        const config: Record<string, any> = {
          'playback.expiryHours': 48,
          'playback.burlMaxRetries': 3,
        };
        return config[key];
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlaybackService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: HttpService, useValue: mockHttpService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<PlaybackService>(PlaybackService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('confirmPlayback - happy path', () => {
    it('should fire burl, log playback event, update status to played', async () => {
      mockPrisma.auctionResult.findUnique.mockResolvedValue({ ...validAuctionResult });
      mockHttpService.get.mockReturnValue(of({ status: 200, data: '' }));

      const result = await service.confirmPlayback(confirmDto);

      expect(result).toEqual({ success: true });
      expect(mockPrisma.auctionResult.findUnique).toHaveBeenCalledWith({
        where: { id: 'result-1' },
        include: { request: true },
      });
      expect(mockHttpService.get).toHaveBeenCalledWith(
        'http://mock:3001/mock/burl?price=2.5&mult=14.2',
        { timeout: 5000 },
      );
      expect(mockPrisma.playbackEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          auctionResultId: 'result-1',
          screenId: 'screen-42',
          durationSeconds: 15,
          impressionMultiplier: 14.2,
          status: 'confirmed',
        }),
      });
      expect(mockPrisma.auctionResult.update).toHaveBeenCalledWith({
        where: { id: 'result-1' },
        data: { status: 'played' },
      });
    });
  });

  describe('confirmPlayback - unknown auction_id', () => {
    it('should throw NotFoundException when auction result not found', async () => {
      mockPrisma.auctionResult.findUnique.mockResolvedValue(null);

      await expect(service.confirmPlayback(confirmDto)).rejects.toThrow(NotFoundException);
    });
  });

  describe('confirmPlayback - already played (idempotent)', () => {
    it('should return success without firing burl when status is played', async () => {
      mockPrisma.auctionResult.findUnique.mockResolvedValue({
        ...validAuctionResult,
        status: 'played',
      });

      const result = await service.confirmPlayback(confirmDto);

      expect(result).toEqual({ success: true });
      expect(mockHttpService.get).not.toHaveBeenCalled();
      expect(mockPrisma.playbackEvent.create).not.toHaveBeenCalled();
    });
  });

  describe('confirmPlayback - expired auction', () => {
    it('should throw BadRequestException when auction is older than 48 hours', async () => {
      const expiredDate = new Date();
      expiredDate.setHours(expiredDate.getHours() - 49);

      mockPrisma.auctionResult.findUnique.mockResolvedValue({
        ...validAuctionResult,
        createdAt: expiredDate,
      });

      await expect(service.confirmPlayback(confirmDto)).rejects.toThrow(BadRequestException);
    });
  });

  describe('confirmPlayback - burl fire fails', () => {
    it('should log playback with status burl_failed and still return success', async () => {
      mockPrisma.auctionResult.findUnique.mockResolvedValue({ ...validAuctionResult });
      mockHttpService.get.mockReturnValue(
        throwError(() => new Error('Connection refused')),
      );

      const result = await service.confirmPlayback(confirmDto);

      expect(result).toEqual({ success: true });
      expect(mockPrisma.playbackEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          auctionResultId: 'result-1',
          status: 'burl_failed',
          burlFiredAt: null,
        }),
      });
      expect(mockPrisma.auctionResult.update).toHaveBeenCalledWith({
        where: { id: 'result-1' },
        data: { status: 'burl_failed' },
      });
    });
  });

  describe('substituteMacros', () => {
    it('should replace ${AUCTION_PRICE} with clearingPrice', () => {
      const url = 'http://example.com/burl?price=${AUCTION_PRICE}';
      const result = service.substituteMacros(url, 3.75, 10);
      expect(result).toBe('http://example.com/burl?price=3.75');
    });

    it('should replace ${AUCTION_MULTIPLIER} with impressionMultiplier', () => {
      const url = 'http://example.com/burl?mult=${AUCTION_MULTIPLIER}';
      const result = service.substituteMacros(url, 2.5, 14.2);
      expect(result).toBe('http://example.com/burl?mult=14.2');
    });

    it('should replace both macros in a single URL', () => {
      const url = 'http://example.com/burl?price=${AUCTION_PRICE}&mult=${AUCTION_MULTIPLIER}';
      const result = service.substituteMacros(url, 2.5, 14.2);
      expect(result).toBe('http://example.com/burl?price=2.5&mult=14.2');
    });
  });
});

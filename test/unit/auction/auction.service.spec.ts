import 'reflect-metadata';

jest.mock('../../../src/prisma/prisma.service', () => ({
  PrismaService: jest.fn().mockImplementation(() => ({})),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { of } from 'rxjs';
import { AuctionService } from '../../../src/auction/auction.service';
import { BidSwitchClient } from '../../../src/auction/bidswitch.client';
import { BidEvaluatorService } from '../../../src/auction/bid-evaluator.service';
import { PrismaService } from '../../../src/prisma/prisma.service';
import { BidRequest } from '../../../src/openrtb/types/bid-request';
import { BidResponse } from '../../../src/openrtb/types/bid-response';

describe('AuctionService', () => {
  let service: AuctionService;
  let mockPrisma: any;
  let mockBidSwitchClient: any;
  let mockBidEvaluator: any;
  let mockConfigService: any;
  let mockHttpService: any;

  const baseBidRequest: BidRequest = {
    id: 'req-123',
    imp: [
      {
        id: 'imp-1',
        bidfloor: 1.0,
        bidfloorcur: 'USD',
        qty: { multiplier: 4.2, sourcetype: 1 },
        banner: { w: 1920, h: 1080 },
      },
    ],
    dooh: {
      id: 'screen-42',
      venuetype: ['transit'],
      publisher: { id: 'pub-1', name: 'Test Publisher' },
    },
    device: {
      devicetype: 8,
      geo: { lat: 12.97, lon: 77.59, country: 'IND' },
    },
    tmax: 1500,
    cur: ['USD'],
  };

  const winningBidResponse: BidResponse = {
    id: 'req-123',
    seatbid: [
      {
        seat: 'dsp-1',
        bid: [
          {
            id: 'bid-1',
            impid: 'imp-1',
            price: 2.5,
            adm: '<img src="ad.jpg"/>',
            nurl: 'https://dsp.example.com/nurl?win=1',
            crid: 'cr-100',
          },
        ],
      },
    ],
  };

  const emptyBidResponse: BidResponse = {
    id: 'req-123',
    seatbid: [],
  };

  beforeEach(async () => {
    mockPrisma = {
      bidRequest: { create: jest.fn().mockResolvedValue({ id: 'req-1' }) },
      bidResponse: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
      auctionResult: { create: jest.fn().mockResolvedValue({ id: 'result-1' }) },
    };

    mockBidSwitchClient = {
      sendBidRequest: jest.fn().mockResolvedValue(winningBidResponse),
    };

    mockBidEvaluator = {
      evaluate: jest.fn().mockReturnValue({
        id: 'bid-1',
        impid: 'imp-1',
        price: 2.5,
        adm: '<img src="ad.jpg"/>',
        nurl: 'https://dsp.example.com/nurl?win=1',
        crid: 'cr-100',
      }),
    };

    mockConfigService = {
      get: jest.fn((key: string) => {
        const config: Record<string, any> = {
          'schain.asi': 'dexwox.com',
          'schain.sid': 'dexdooh',
          'schain.hp': 1,
        };
        return config[key];
      }),
    };

    mockHttpService = {
      get: jest.fn().mockReturnValue(of({ data: '', status: 200 })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuctionService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: BidSwitchClient, useValue: mockBidSwitchClient },
        { provide: BidEvaluatorService, useValue: mockBidEvaluator },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: HttpService, useValue: mockHttpService },
      ],
    }).compile();

    service = module.get<AuctionService>(AuctionService);
  });

  it('should return winning bid in OpenRTB response and log to DB', async () => {
    const result = await service.runAuction({ ...baseBidRequest });

    // Should return winner in OpenRTB format
    expect(result.id).toBe('req-123');
    expect(result.seatbid).toHaveLength(1);
    expect(result.seatbid[0].bid[0].id).toBe('bid-1');
    expect(result.seatbid[0].bid[0].price).toBe(2.5);
    expect(result.cur).toBe('USD');

    // Should log bid_request to DB
    expect(mockPrisma.bidRequest.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.bidRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          id: 'req-123',
          screenId: 'screen-42',
          floorPrice: 1.0,
          floorCurrency: 'USD',
          impressionMultiplier: 4.2,
          venueType: 'transit',
        }),
      }),
    );

    // Should log bid_responses to DB
    expect(mockPrisma.bidResponse.createMany).toHaveBeenCalledTimes(1);

    // Should log auction_result to DB
    expect(mockPrisma.auctionResult.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.auctionResult.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          requestId: 'req-123',
          winningBidId: 'bid-1',
          clearingPrice: 2.5,
          status: 'won',
        }),
      }),
    );
  });

  it('should return no-fill with nbr=2 when no bid clears floor', async () => {
    mockBidEvaluator.evaluate.mockReturnValue(null);

    const result = await service.runAuction({ ...baseBidRequest });

    expect(result.id).toBe('req-123');
    expect(result.seatbid).toEqual([]);
    expect(result.nbr).toBe(2);

    // Should still log auction result with no winner
    expect(mockPrisma.auctionResult.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          requestId: 'req-123',
          status: 'no_fill',
        }),
      }),
    );
  });

  it('should return no-fill when BidSwitch returns empty seatbid', async () => {
    mockBidSwitchClient.sendBidRequest.mockResolvedValue(emptyBidResponse);
    mockBidEvaluator.evaluate.mockReturnValue(null);

    const result = await service.runAuction({ ...baseBidRequest });

    expect(result.id).toBe('req-123');
    expect(result.seatbid).toEqual([]);
    expect(result.nbr).toBe(2);
    expect(mockBidEvaluator.evaluate).toHaveBeenCalledWith([], 1.0);
  });

  it('should enrich request with schain node from config', async () => {
    await service.runAuction({ ...baseBidRequest });

    const sentRequest = mockBidSwitchClient.sendBidRequest.mock.calls[0][0];
    expect(sentRequest.source).toBeDefined();
    expect(sentRequest.source.schain).toBeDefined();
    expect(sentRequest.source.schain.ver).toBe('1.0');
    expect(sentRequest.source.schain.complete).toBe(1);
    expect(sentRequest.source.schain.nodes).toHaveLength(1);
    expect(sentRequest.source.schain.nodes[0]).toEqual(
      expect.objectContaining({
        asi: 'dexwox.com',
        sid: 'dexdooh',
        hp: 1,
        rid: 'req-123',
      }),
    );
  });

  it('should fire nurl asynchronously when winner has nurl', async () => {
    await service.runAuction({ ...baseBidRequest });

    // Allow microtask queue to flush for fire-and-forget
    await new Promise((resolve) => setImmediate(resolve));

    expect(mockHttpService.get).toHaveBeenCalledTimes(1);
    expect(mockHttpService.get).toHaveBeenCalledWith(
      'https://dsp.example.com/nurl?win=1',
      expect.any(Object),
    );
  });

  it('should not fire nurl when winner has no nurl', async () => {
    mockBidEvaluator.evaluate.mockReturnValue({
      id: 'bid-1',
      impid: 'imp-1',
      price: 2.5,
      adm: '<img src="ad.jpg"/>',
      crid: 'cr-100',
    });

    await service.runAuction({ ...baseBidRequest });
    await new Promise((resolve) => setImmediate(resolve));

    expect(mockHttpService.get).not.toHaveBeenCalled();
  });

  it('should cap tmax at 2000 if not set', async () => {
    const requestNoTmax = { ...baseBidRequest };
    delete requestNoTmax.tmax;

    await service.runAuction(requestNoTmax);

    const sentRequest = mockBidSwitchClient.sendBidRequest.mock.calls[0][0];
    expect(sentRequest.tmax).toBe(2000);
  });

  it('should ensure cur is set to USD', async () => {
    const requestNoCur = { ...baseBidRequest };
    delete requestNoCur.cur;

    await service.runAuction(requestNoCur);

    const sentRequest = mockBidSwitchClient.sendBidRequest.mock.calls[0][0];
    expect(sentRequest.cur).toEqual(['USD']);
  });
});

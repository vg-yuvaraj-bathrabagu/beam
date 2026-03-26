import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { of, throwError } from 'rxjs';
import { AxiosResponse, AxiosHeaders } from 'axios';
import { BidSwitchClient } from '../../../src/auction/bidswitch.client';
import { buildBidRequest } from '../../fixtures/valid-bid-request';
import { buildBidResponse } from '../../fixtures/valid-bid-response';
import { BidResponse } from '../../../src/openrtb/types/bid-response';

describe('BidSwitchClient', () => {
  let client: BidSwitchClient;
  let httpService: { post: jest.Mock };

  beforeEach(async () => {
    httpService = { post: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BidSwitchClient,
        { provide: HttpService, useValue: httpService },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              const config: Record<string, any> = {
                'bidswitch.endpoint': 'http://mock:3001/openrtb2',
                'bidswitch.gzipEnabled': true,
                'bidswitch.timeoutBufferMs': 200,
              };
              return config[key];
            }),
          },
        },
      ],
    }).compile();
    client = module.get(BidSwitchClient);
  });

  it('should return bid response on success', async () => {
    const mockResponse: AxiosResponse<BidResponse> = {
      data: buildBidResponse(),
      status: 200,
      statusText: 'OK',
      headers: {},
      config: { headers: new AxiosHeaders() },
    };
    httpService.post.mockReturnValue(of(mockResponse));

    const result = await client.sendBidRequest(buildBidRequest());
    expect(result.seatbid).toHaveLength(1);
    expect(result.seatbid[0].bid[0].price).toBe(2.50);
  });

  it('should return empty seatbid on timeout', async () => {
    httpService.post.mockReturnValue(throwError(() => ({ code: 'ECONNABORTED' })));

    const result = await client.sendBidRequest(buildBidRequest());
    expect(result.seatbid).toHaveLength(0);
  });

  it('should return empty seatbid on 5xx error', async () => {
    httpService.post.mockReturnValue(throwError(() => ({ response: { status: 503 } })));

    const result = await client.sendBidRequest(buildBidRequest());
    expect(result.seatbid).toHaveLength(0);
  });

  it('should set timeout based on tmax minus buffer', async () => {
    const mockResponse: AxiosResponse<BidResponse> = {
      data: buildBidResponse(),
      status: 200,
      statusText: 'OK',
      headers: {},
      config: { headers: new AxiosHeaders() },
    };
    httpService.post.mockReturnValue(of(mockResponse));

    await client.sendBidRequest(buildBidRequest({ tmax: 2000 }));

    expect(httpService.post).toHaveBeenCalledWith(
      'http://mock:3001/openrtb2',
      expect.anything(),
      expect.objectContaining({ timeout: 1800 }),
    );
  });
});

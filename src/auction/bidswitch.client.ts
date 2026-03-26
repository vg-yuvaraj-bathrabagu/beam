import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { BidRequest } from '../openrtb/types/bid-request';
import { BidResponse } from '../openrtb/types/bid-response';

@Injectable()
export class BidSwitchClient {
  private readonly endpoint: string;
  private readonly timeoutBuffer: number;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.endpoint = this.configService.get<string>('bidswitch.endpoint', { infer: true }) ?? 'http://localhost:3001/openrtb2';
    this.timeoutBuffer = this.configService.get<number>('bidswitch.timeoutBufferMs', { infer: true }) ?? 200;
  }

  async sendBidRequest(request: BidRequest): Promise<BidResponse> {
    const timeout = (request.tmax || 2000) - this.timeoutBuffer;

    try {
      const response = await firstValueFrom(
        this.httpService.post<BidResponse>(this.endpoint, request, {
          timeout,
          headers: {
            'Content-Type': 'application/json',
            'Accept-Encoding': 'gzip',
          },
        }),
      );
      return response.data;
    } catch (error: any) {
      return { id: request.id, seatbid: [] };
    }
  }
}

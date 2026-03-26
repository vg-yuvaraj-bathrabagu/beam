import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { BidSwitchClient } from './bidswitch.client';
import { BidEvaluatorService } from './bid-evaluator.service';
import { PrismaService } from '../prisma/prisma.service';
import { BidRequest } from '../openrtb/types/bid-request';
import { BidResponse, Bid } from '../openrtb/types/bid-response';

@Injectable()
export class AuctionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bidswitchClient: BidSwitchClient,
    private readonly bidEvaluator: BidEvaluatorService,
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {}

  async runAuction(request: BidRequest): Promise<BidResponse> {
    // 1. Enrich request
    this.enrichRequest(request);

    // 2. Log bid_request to DB
    await this.prisma.bidRequest.create({
      data: {
        id: request.id,
        screenId: request.dooh.id,
        floorPrice: request.imp[0].bidfloor,
        floorCurrency: request.imp[0].bidfloorcur,
        impressionMultiplier: request.imp[0].qty.multiplier,
        venueType: request.dooh.venuetype?.[0],
        requestPayload: JSON.parse(JSON.stringify(request)),
      },
    });

    // 3. Call BidSwitch
    const bsResponse = await this.bidswitchClient.sendBidRequest(request);

    // 4. Extract all bids and log bid_responses to DB
    const allBids: Bid[] = bsResponse.seatbid.flatMap((sb) => sb.bid);

    if (allBids.length > 0) {
      await this.prisma.bidResponse.createMany({
        data: allBids.map((bid) => ({
          requestId: request.id,
          bidder: bsResponse.seatbid.find((sb) => sb.bid.includes(bid))?.seat ?? 'unknown',
          bidPrice: bid.price,
          creativeId: bid.crid,
          creativeUrl: bid.adm,
          dealId: bid.dealid,
        })),
      });
    }

    // 5. Evaluate bids
    const winner = this.bidEvaluator.evaluate(allBids, request.imp[0].bidfloor);

    // 6. Log auction_result
    await this.prisma.auctionResult.create({
      data: {
        requestId: request.id,
        winningBidId: winner?.id ?? undefined,
        clearingPrice: winner?.price ?? undefined,
        creativeUrl: winner?.adm ?? undefined,
        nurl: winner?.nurl ?? undefined,
        burl: winner?.burl ?? undefined,
        status: winner ? 'won' : 'no_fill',
      },
    });

    // 7. If winner: fire nurl async, return response
    if (winner) {
      if (winner.nurl) {
        this.fireNurl(winner.nurl);
      }

      return {
        id: request.id,
        seatbid: [
          {
            bid: [winner],
            seat: bsResponse.seatbid.find((sb) =>
              sb.bid.some((b) => b.id === winner.id),
            )?.seat,
          },
        ],
        cur: 'USD',
      };
    }

    // 8. No winner
    return { id: request.id, seatbid: [], nbr: 2 };
  }

  private enrichRequest(request: BidRequest): void {
    // Add schain
    const asi = this.configService.get<string>('schain.asi') ?? 'dexwox.com';
    const sid = this.configService.get<string>('schain.sid') ?? 'dexdooh';
    const hp = this.configService.get<number>('schain.hp') ?? 1;

    request.source = {
      ...request.source,
      schain: {
        complete: 1,
        ver: '1.0',
        nodes: [
          {
            asi,
            sid,
            hp,
            rid: request.id,
          },
        ],
      },
    };

    // Cap tmax at 2000 if not set
    if (!request.tmax) {
      request.tmax = 2000;
    }

    // Ensure cur = ['USD']
    if (!request.cur || request.cur.length === 0) {
      request.cur = ['USD'];
    }
  }

  private fireNurl(nurl: string): void {
    firstValueFrom(this.httpService.get(nurl, { timeout: 5000 })).catch(() => {
      // Silently ignore nurl errors
    });
  }
}

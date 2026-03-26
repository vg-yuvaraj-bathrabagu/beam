import { Controller, Post, Body } from '@nestjs/common';
import { AuctionService } from './auction.service';
import { BidRequestDto } from '../openrtb/validators/bid-request.validator';
import { BidRequest } from '../openrtb/types/bid-request';

@Controller('openrtb2')
export class AuctionController {
  constructor(private readonly auctionService: AuctionService) {}

  @Post('auction')
  async auction(@Body() request: BidRequestDto) {
    return this.auctionService.runAuction(request as unknown as BidRequest);
  }
}

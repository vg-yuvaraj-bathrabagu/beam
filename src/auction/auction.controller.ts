import { Controller, Post, Body } from '@nestjs/common';
import { AuctionService } from './auction.service';
import { BidRequestDto } from '../openrtb/validators/bid-request.validator';

@Controller('openrtb2')
export class AuctionController {
  constructor(private readonly auctionService: AuctionService) {}

  @Post('auction')
  async auction(@Body() request: BidRequestDto) {
    return this.auctionService.runAuction(request as any);
  }
}

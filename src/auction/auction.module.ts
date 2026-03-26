import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { AuctionController } from './auction.controller';
import { AuctionService } from './auction.service';
import { BidSwitchClient } from './bidswitch.client';
import { BidEvaluatorService } from './bid-evaluator.service';

@Module({
  imports: [HttpModule],
  controllers: [AuctionController],
  providers: [AuctionService, BidSwitchClient, BidEvaluatorService],
  exports: [AuctionService],
})
export class AuctionModule {}

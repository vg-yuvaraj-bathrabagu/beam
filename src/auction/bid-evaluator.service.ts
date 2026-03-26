import { Injectable } from '@nestjs/common';
import { Bid } from '../openrtb/types/bid-response';

@Injectable()
export class BidEvaluatorService {
  evaluate(bids: Bid[], floorPrice: number): Bid | null {
    const eligible = bids.filter((b) => b.price >= floorPrice);
    if (eligible.length === 0) return null;

    eligible.sort((a, b) => {
      if (b.price !== a.price) return b.price - a.price;
      return a.id.localeCompare(b.id);
    });

    return eligible[0];
  }
}

import { BidEvaluatorService } from '../../../src/auction/bid-evaluator.service';
import { Bid } from '../../../src/openrtb/types/bid-response';

describe('BidEvaluatorService', () => {
  let service: BidEvaluatorService;

  beforeEach(() => {
    service = new BidEvaluatorService();
  });

  it('should return the highest bid above floor', () => {
    const bids: Bid[] = [
      { id: 'b1', impid: '1', price: 1.50 },
      { id: 'b2', impid: '1', price: 3.00 },
      { id: 'b3', impid: '1', price: 2.25 },
    ];
    const winner = service.evaluate(bids, 1.00);
    expect(winner?.id).toBe('b2');
    expect(winner?.price).toBe(3.00);
  });

  it('should return null when no bids clear floor', () => {
    const bids: Bid[] = [
      { id: 'b1', impid: '1', price: 0.30 },
      { id: 'b2', impid: '1', price: 0.40 },
    ];
    const winner = service.evaluate(bids, 0.50);
    expect(winner).toBeNull();
  });

  it('should return null for empty bids array', () => {
    const winner = service.evaluate([], 0.50);
    expect(winner).toBeNull();
  });

  it('should include bid exactly at floor price', () => {
    const bids: Bid[] = [{ id: 'b1', impid: '1', price: 0.50 }];
    const winner = service.evaluate(bids, 0.50);
    expect(winner?.id).toBe('b1');
  });

  it('should break ties deterministically by bid id', () => {
    const bids: Bid[] = [
      { id: 'b2', impid: '1', price: 2.00 },
      { id: 'b1', impid: '1', price: 2.00 },
    ];
    const winner = service.evaluate(bids, 1.00);
    expect(winner?.id).toBe('b1');
  });
});

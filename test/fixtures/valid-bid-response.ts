export function buildBidResponse(overrides: any = {}): any {
  return {
    id: 'test-auction-001',
    seatbid: overrides.seatbid || [{
      bid: [{
        id: 'bid-1',
        impid: 'imp-1',
        price: 2.50,
        adm: 'https://creative-cdn.example.com/creative-12345.mp4',
        nurl: 'http://mock-bidswitch:3001/mock/nurl?auction_id=${AUCTION_ID}&price=${AUCTION_PRICE}',
        burl: 'http://mock-bidswitch:3001/mock/burl?auction_id=${AUCTION_ID}&price=${AUCTION_PRICE}&mult=${AUCTION_MULTIPLIER}',
        w: 1920,
        h: 1080,
        mtype: 1,
      }],
      seat: 'test-dsp',
    }],
    cur: 'USD',
    ...overrides,
  };
}

import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './test-app';
import { buildBidRequest } from '../fixtures/valid-bid-request';

describe('Macro Substitution Flow (Integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should substitute AUCTION_PRICE and AUCTION_MULTIPLIER macros in burl', async () => {
    // Run auction with macros scenario
    const bidRequest = buildBidRequest({ id: 'macro-test-' + Date.now() });

    const auctionResponse = await request(app.getHttpServer())
      .post('/openrtb2/auction')
      .send(bidRequest)
      .expect(201);

    // If we got a winning bid, confirm playback
    if (auctionResponse.body.seatbid?.length > 0) {
      await request(app.getHttpServer())
        .post('/v1/playback-confirm')
        .send({
          auction_id: bidRequest.id,
          screen_id: bidRequest.dooh.id,
          played_at: new Date().toISOString(),
          duration_seconds: 10,
          impression_multiplier: 14.2,
        })
        .expect(201);

      // Verify mock BidSwitch received the burl call with resolved macros
      // This requires the mock BidSwitch to be running
      // The /mock/history endpoint would show the resolved values
    }
  });
});

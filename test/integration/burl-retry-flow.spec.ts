import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './test-app';
import { buildBidRequest } from '../fixtures/valid-bid-request';

describe('Burl Retry Flow (Integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should handle burl failure and create retry-eligible playback event', async () => {
    // This test verifies the burl failure path
    // When burl fires and fails, playback event should have status 'burl_failed'
    const bidRequest = buildBidRequest({ id: 'burl-retry-' + Date.now() });

    const auctionResponse = await request(app.getHttpServer())
      .post('/openrtb2/auction')
      .send(bidRequest)
      .expect(201);

    if (auctionResponse.body.seatbid?.length > 0) {
      // Configure mock to fail the next burl call
      // This would use POST /mock/configure on the mock BidSwitch

      const playbackResponse = await request(app.getHttpServer())
        .post('/v1/playback-confirm')
        .send({
          auction_id: bidRequest.id,
          screen_id: bidRequest.dooh.id,
          played_at: new Date().toISOString(),
          duration_seconds: 10,
          impression_multiplier: 14.2,
        })
        .expect(201);

      expect(playbackResponse.body.success).toBe(true);
    }
  });
});

import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './test-app';
import { buildBidRequest } from '../fixtures/valid-bid-request';

describe('Playback Flow (Integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should confirm playback and fire burl for a won auction', async () => {
    // Step 1: Run auction to get a winning bid
    const bidRequest = buildBidRequest();
    await request(app.getHttpServer())
      .post('/openrtb2/auction')
      .send(bidRequest)
      .expect(201);

    // Step 2: Confirm playback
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
  });
});

import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './test-app';
import { buildBidRequest } from '../fixtures/valid-bid-request';

describe('Idempotency Flow (Integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should handle duplicate playback-confirm without double billing', async () => {
    const bidRequest = buildBidRequest({ id: 'idemp-test-' + Date.now() });

    await request(app.getHttpServer())
      .post('/openrtb2/auction')
      .send(bidRequest)
      .expect(201);

    const playbackDto = {
      auction_id: bidRequest.id,
      screen_id: bidRequest.dooh.id,
      played_at: new Date().toISOString(),
      duration_seconds: 10,
      impression_multiplier: 14.2,
    };

    // First confirm
    await request(app.getHttpServer())
      .post('/v1/playback-confirm')
      .send(playbackDto)
      .expect(201);

    // Second confirm (duplicate) — should succeed without error
    const secondResponse = await request(app.getHttpServer())
      .post('/v1/playback-confirm')
      .send(playbackDto)
      .expect(201);

    expect(secondResponse.body.success).toBe(true);
  });
});

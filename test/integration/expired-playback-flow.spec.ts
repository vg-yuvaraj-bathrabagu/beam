import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './test-app';

describe('Expired Playback Flow (Integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should reject playback confirmation for non-existent auction', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/playback-confirm')
      .send({
        auction_id: 'non-existent-auction-id',
        screen_id: 'screen-1',
        played_at: new Date().toISOString(),
        duration_seconds: 10,
        impression_multiplier: 14.2,
      })
      .expect(404);

    expect(response.body.message).toBeDefined();
  });
});

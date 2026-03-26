import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './test-app';
import { buildBidRequest } from '../fixtures/valid-bid-request';

describe('No Bid Flow (Integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should return empty seatbid with nbr=2 when mock returns no bid', async () => {
    const bidRequest = buildBidRequest();

    const response = await request(app.getHttpServer())
      .post('/openrtb2/auction')
      .send(bidRequest)
      .set('X-Mock-Scenario', 'no-bid')
      .expect(201);

    expect(response.body.id).toBe(bidRequest.id);
    expect(response.body.seatbid).toEqual([]);
    expect(response.body.nbr).toBe(2);
  });
});

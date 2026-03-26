import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './test-app';
import { buildBidRequest } from '../fixtures/valid-bid-request';

describe('Auction Flow (Integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should return a winning bid for a valid DOOH request', async () => {
    const bidRequest = buildBidRequest();

    const response = await request(app.getHttpServer())
      .post('/openrtb2/auction')
      .send(bidRequest)
      .expect(201);

    expect(response.body.id).toBe(bidRequest.id);
    expect(response.body.seatbid).toBeDefined();
  });

  it('should complete auction within tmax', async () => {
    const bidRequest = buildBidRequest({ tmax: 2000 });
    const start = Date.now();

    await request(app.getHttpServer())
      .post('/openrtb2/auction')
      .send(bidRequest);

    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(2000);
  });
});

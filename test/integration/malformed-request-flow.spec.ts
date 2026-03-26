import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './test-app';

describe('Malformed Request Flow (Integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should return 400 for request missing dooh object', async () => {
    await request(app.getHttpServer())
      .post('/openrtb2/auction')
      .send({ id: 'bad-req', imp: [], device: { devicetype: 8, geo: { lat: 10, lon: 76 } } })
      .expect(400);
  });

  it('should return 400 for request with wrong devicetype', async () => {
    await request(app.getHttpServer())
      .post('/openrtb2/auction')
      .send({
        id: 'bad-req-2',
        imp: [{ id: '1', bidfloor: 0.5, bidfloorcur: 'USD', qty: { multiplier: 10, sourcetype: 1 }, banner: { w: 1920, h: 1080 } }],
        dooh: { id: 'screen-1', publisher: { id: 'pub-1' } },
        device: { devicetype: 2, geo: { lat: 10, lon: 76 } },
      })
      .expect(400);
  });
});

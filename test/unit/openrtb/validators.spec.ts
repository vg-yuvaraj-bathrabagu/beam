import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { BidRequestDto } from '../../../src/openrtb/validators/bid-request.validator';
import { buildBidRequest } from '../../fixtures/valid-bid-request';

describe('BidRequest Validator', () => {
  it('should pass with a valid DOOH bid request', async () => {
    const dto = plainToInstance(BidRequestDto, buildBidRequest());
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when dooh object is missing', async () => {
    const data = buildBidRequest();
    delete (data as any).dooh;
    const dto = plainToInstance(BidRequestDto, data);
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail when imp array is empty', async () => {
    const dto = plainToInstance(BidRequestDto, buildBidRequest({ imp: [] }));
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail when device.devicetype is not 8', async () => {
    const dto = plainToInstance(BidRequestDto, buildBidRequest({
      device: { devicetype: 2, geo: { lat: 10, lon: 76 } },
    }));
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail when bidfloor is zero', async () => {
    const dto = plainToInstance(BidRequestDto, buildBidRequest({
      imp: [{
        id: '1',
        bidfloor: 0,
        bidfloorcur: 'USD',
        qty: { multiplier: 10, sourcetype: 1 },
        banner: { w: 1920, h: 1080 },
      }],
    }));
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});

import { registerAs } from '@nestjs/config';

export const bidswitchConfig = registerAs('bidswitch', () => ({
  endpoint: process.env.BIDSWITCH_ENDPOINT || 'http://localhost:3001/openrtb2',
  seatId: process.env.BIDSWITCH_SEAT_ID || 'dexdooh',
  gzipEnabled: true,
  timeoutBufferMs: 200,
}));

export const feesConfig = registerAs('fees', () => ({
  bidswitch: 0.08,
  dexwox: 0.10,
}));

export const playbackConfig = registerAs('playback', () => ({
  expiryHours: parseInt(process.env.PLAYBACK_EXPIRY_HOURS || '48', 10),
  burlMaxRetries: 3,
  burlRetryCronInterval: '*/15 * * * *',
}));

export const settlementConfig = registerAs('settlement', () => ({
  cronSchedule: '0 2 1 * *',
  exchangeRateSource: 'RBI',
}));

export const schainConfig = registerAs('schain', () => ({
  asi: 'dexwox.com',
  sid: 'dexdooh',
  hp: 1,
}));

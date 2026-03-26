export function buildBidRequest(overrides: any = {}): any {
  return {
    id: 'test-auction-001',
    imp: overrides.imp || [{
      id: 'imp-1',
      banner: { w: 1920, h: 1080, mimes: ['image/jpeg', 'video/mp4'] },
      bidfloor: 0.50,
      bidfloorcur: 'USD',
      qty: { multiplier: 14.2, sourcetype: 1 },
    }],
    dooh: overrides.dooh || {
      id: 'screen-47-kochi-mall',
      name: 'Kochi LuLu Mall',
      venuetype: ['retail.shopping'],
      venuetypetax: 1,
      publisher: { id: 'pickadspace', name: 'PickAdSpace', domain: 'pickadspace.com' },
    },
    device: overrides.device || {
      devicetype: 8,
      geo: { lat: 10.0271, lon: 76.3084, type: 1, country: 'IND', region: 'KL', city: 'Kochi' },
      w: 1920,
      h: 1080,
    },
    at: 1,
    tmax: 2000,
    cur: ['USD'],
    ...overrides,
  };
}

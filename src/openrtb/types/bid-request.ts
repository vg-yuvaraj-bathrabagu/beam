export interface BidRequest {
  id: string;
  imp: Imp[];
  dooh: DOOH;
  device: Device;
  at?: number;
  tmax?: number;
  cur?: string[];
  source?: Source;
}

export interface DOOH {
  id: string;
  name?: string;
  venuetype?: string[];
  venuetypetax?: number;
  publisher: Publisher;
  domain?: string;
  keywords?: string;
}

export interface Publisher {
  id: string;
  name?: string;
  domain?: string;
}

export interface Imp {
  id: string;
  banner?: Banner;
  video?: Video;
  bidfloor: number;
  bidfloorcur: string;
  qty: Qty;
}

export interface Qty {
  multiplier: number;
  sourcetype: number;
}

export interface Banner {
  w: number;
  h: number;
  mimes?: string[];
}

export interface Video {
  mimes: string[];
  protocols?: number[];
  w?: number;
  h?: number;
  minduration?: number;
  maxduration?: number;
}

export interface Device {
  devicetype: number;
  geo: Geo;
  w?: number;
  h?: number;
}

export interface Geo {
  lat: number;
  lon: number;
  type?: number;
  country?: string;
  region?: string;
  city?: string;
}

export interface Source {
  schain?: SupplyChain;
}

export interface SupplyChain {
  complete: number;
  nodes: SupplyChainNode[];
  ver: string;
}

export interface SupplyChainNode {
  asi: string;
  sid: string;
  hp: number;
  rid?: string;
  name?: string;
  domain?: string;
}

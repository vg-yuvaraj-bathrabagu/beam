export interface BidResponse {
  id: string;
  seatbid: SeatBid[];
  cur?: string;
  nbr?: number;
}

export interface SeatBid {
  bid: Bid[];
  seat?: string;
}

export interface Bid {
  id: string;
  impid: string;
  price: number;
  adm?: string;
  nurl?: string;
  burl?: string;
  w?: number;
  h?: number;
  mtype?: number;
  crid?: string;
  dealid?: string;
}

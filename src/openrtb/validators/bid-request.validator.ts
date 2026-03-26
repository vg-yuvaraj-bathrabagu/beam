import {
  IsString,
  IsNumber,
  IsArray,
  IsOptional,
  ValidateNested,
  ArrayMinSize,
  Min,
  Equals,
  IsNotEmpty,
  IsDefined,
} from 'class-validator';
import { Type } from 'class-transformer';

export class PublisherDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  domain?: string;
}

export class GeoDto {
  @IsNumber()
  lat: number;

  @IsNumber()
  lon: number;

  @IsOptional()
  @IsNumber()
  type?: number;

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  region?: string;

  @IsOptional()
  @IsString()
  city?: string;
}

export class BannerDto {
  @IsNumber()
  w: number;

  @IsNumber()
  h: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  mimes?: string[];
}

export class QtyDto {
  @IsNumber()
  @Min(0.01)
  multiplier: number;

  @IsNumber()
  sourcetype: number;
}

export class ImpDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsNumber()
  @Min(0.01)
  bidfloor: number;

  @IsString()
  @IsNotEmpty()
  bidfloorcur: string;

  @ValidateNested()
  @Type(() => QtyDto)
  qty: QtyDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => BannerDto)
  banner?: BannerDto;
}

export class DOOHDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @ValidateNested()
  @Type(() => PublisherDto)
  publisher: PublisherDto;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  venuetype?: string[];

  @IsOptional()
  @IsNumber()
  venuetypetax?: number;
}

export class DeviceDto {
  @Equals(8)
  devicetype: number;

  @ValidateNested()
  @Type(() => GeoDto)
  geo: GeoDto;

  @IsOptional()
  @IsNumber()
  w?: number;

  @IsOptional()
  @IsNumber()
  h?: number;
}

export class BidRequestDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ImpDto)
  imp: ImpDto[];

  @IsDefined({ message: 'dooh object is required for DOOH bid requests' })
  @ValidateNested()
  @Type(() => DOOHDto)
  dooh: DOOHDto;

  @ValidateNested()
  @Type(() => DeviceDto)
  device: DeviceDto;

  @IsOptional()
  @IsNumber()
  at?: number;

  @IsOptional()
  @IsNumber()
  tmax?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  cur?: string[];
}

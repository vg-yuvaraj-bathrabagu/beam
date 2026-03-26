import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.module';
import { AuctionModule } from './auction/auction.module';
import { PlaybackModule } from './playback/playback.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { SettlementModule } from './settlement/settlement.module';
import { HealthModule } from './health/health.module';
import { StaticModule } from './static/static.module';
import {
  bidswitchConfig,
  feesConfig,
  playbackConfig,
  settlementConfig,
  schainConfig,
} from './config/configuration';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [bidswitchConfig, feesConfig, playbackConfig, settlementConfig, schainConfig],
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL || 'info',
        transport:
          process.env.NODE_ENV !== 'production'
            ? { target: 'pino-pretty', options: { colorize: true, singleLine: true } }
            : undefined,
      },
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuctionModule,
    PlaybackModule,
    AnalyticsModule,
    SettlementModule,
    HealthModule,
    StaticModule,
  ],
})
export class AppModule {}

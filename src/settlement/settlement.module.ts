import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { SettlementService } from './settlement.service';
import { SettlementCron } from './settlement.cron';

@Module({
  imports: [ScheduleModule.forRoot()],
  providers: [SettlementService, SettlementCron],
  exports: [SettlementService],
})
export class SettlementModule {}

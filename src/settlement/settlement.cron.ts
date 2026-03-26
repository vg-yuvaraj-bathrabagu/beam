import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { SettlementService } from './settlement.service';

@Injectable()
export class SettlementCron {
  constructor(private readonly settlementService: SettlementService) {}

  @Cron('0 2 1 * *') // 1st of month, 02:00 UTC
  async handleMonthlySettlement() {
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const periodEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    await this.settlementService.runSettlement(periodStart, periodEnd);
  }
}

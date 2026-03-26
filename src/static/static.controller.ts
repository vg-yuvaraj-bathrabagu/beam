import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { join } from 'path';

@Controller()
export class StaticController {
  @Get('sellers.json')
  getSellers(@Res() res: Response): void {
    res.sendFile(join(__dirname, '..', 'static', 'sellers.json'));
  }
}

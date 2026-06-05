import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FinanceService } from '../services/finance.service';
import { DepositStep1Dto } from '../dtos/deposit-step1.dto';
import { DepositStep2Dto } from '../dtos/deposit-step2.dto';
import { WithdrawDto } from '../dtos/withdraw.dto';
import { GetUser } from '../../../commons/decorators/get-user.decorator';
import { route } from '../../../commons/routes';

@ApiTags('Finance')
@ApiBearerAuth()
@Controller()
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Post(route.finance.POSTdepositStep1.path)
  async depositStep1(@GetUser() user: any, @Body() body: DepositStep1Dto) {
    return this.financeService.depositStep1(user.id, body);
  }

  @Post(route.finance.POSTdepositStep2.path)
  async depositStep2(@GetUser() user: any, @Body() body: DepositStep2Dto) {
    return this.financeService.depositStep2(user.id, body);
  }

  @Get(route.finance.GETdepositHistory.path)
  async depositHistory(@GetUser() user: any) {
    return this.financeService.getDepositHistory(user.id);
  }

  @Post(route.finance.POSTwithdraw.path)
  async withdraw(@GetUser() user: any, @Body() body: WithdrawDto) {
    return this.financeService.withdraw(user.id, body);
  }
}

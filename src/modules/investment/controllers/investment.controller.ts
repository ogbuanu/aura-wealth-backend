import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InvestmentService } from '../services/investment.service';
import { AllocateInvestmentDto } from '../dtos/allocate-investment.dto';
import { ClaimOptionsDto } from '../dtos/claim-options.dto';
import { GetUser } from '../../../commons/decorators/get-user.decorator';
import { route } from '../../../commons/routes';

@ApiTags('Investments')
@ApiBearerAuth()
@Controller()
export class InvestmentController {
  constructor(private readonly investmentService: InvestmentService) {}

  @Post(route.investment.POSTallocate.path)
  async allocate(@GetUser() user: any, @Body() body: AllocateInvestmentDto) {
    return this.investmentService.allocate(user.id, body);
  }

  @Post(route.investment.POSTclaimOptions.path)
  async claimOptions(@GetUser() user: any, @Body() body: ClaimOptionsDto) {
    return this.investmentService.claimOptions(user.id, body);
  }
}

import { Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ReferralService } from '../services/referral.service';
import { GetUser } from '../../../commons/decorators/get-user.decorator';
import { route } from '../../../commons/routes';

@ApiTags('Referrals')
@ApiBearerAuth()
@Controller()
export class ReferralController {
  constructor(private readonly referralService: ReferralService) {}

  @Get(route.referral.GETstats.path)
  async getStats(@GetUser() user: any) {
    return this.referralService.getStats(user.id);
  }

  @Post(route.referral.POSTclaimMilestone.path)
  async claimMilestone(@GetUser() user: any) {
    return this.referralService.claimMilestone(user.id);
  }
}

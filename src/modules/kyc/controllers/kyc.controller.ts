import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { KycService } from '../services/kyc.service';
import { SubmitKycDto } from '../dtos/submit-kyc.dto';
import { GetUser } from '../../../commons/decorators/get-user.decorator';
import { route } from '../../../commons/routes';

@ApiTags('KYC')
@ApiBearerAuth()
@Controller()
export class KycController {
  constructor(private readonly kycService: KycService) {}

  @Get(route.kyc.GETstatus.path)
  async getStatus(@GetUser() user: any) {
    return this.kycService.getStatus(user.id);
  }

  @Post(route.kyc.POSTsubmit.path)
  async submit(@GetUser() user: any, @Body() body: SubmitKycDto) {
    return this.kycService.submitKyc(user.id, body);
  }
}

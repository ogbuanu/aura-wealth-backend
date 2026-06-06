import { Body, Controller, Get, HttpCode, HttpStatus, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DashboardService } from '../services/dashboard.service';
import { UpdateSettingsDto } from '../dtos/update-settings.dto';
import { GetUser } from '../../../commons/decorators/get-user.decorator';
import { route } from '../../../commons/routes';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller()
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get(route.dashboard.GETme.path)
  @HttpCode(HttpStatus.OK)
  async getMe(@GetUser() user: any) {
    return this.dashboardService.getUserProfile(user.id);
  }

  @Get(route.dashboard.GETopoverview.path)
  async getOverview(@GetUser() user: any) {
    return this.dashboardService.getOverview(user.id);
  }

  @Put(route.dashboard.PUTsettingsUpdate.path)
  async updateSettings(@GetUser() user: any, @Body() body: UpdateSettingsDto) {
    return this.dashboardService.updateSettings(user.id, body);
  }
}

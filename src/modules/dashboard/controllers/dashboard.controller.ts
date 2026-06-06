import { Body, Controller, Get, HttpCode, HttpStatus, Patch, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DashboardService } from '../services/dashboard.service';
import { UpdateSettingsDto } from '../dtos/update-settings.dto';
import { UpdateProfileDto } from '../dtos/update-profile.dto';
import { GetUser } from '../../../commons/decorators/get-user.decorator';
import { route } from '../../../commons/routes';

/**
 * Dashboard controller — all routes are authenticated (JWT required).
 *
 * Routes:
 *   GET   /api/user/me                        → full user profile + KYC status
 *   GET   /api/dashboard/overview             → wallet balances, yield, recent transactions
 *   PUT   /api/dashboard/settings/update      → legacy profile update (kept for compat)
 *   PATCH /api/dashboard/profile              → preferred profile update (firstName/lastName/profilePicture)
 *   GET   /api/dashboard/cloudinary/prepare   → signed Cloudinary upload credentials
 */
@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller()
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get(route.dashboard.GETme.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get authenticated user profile + KYC status' })
  async getMe(@GetUser() user: any) {
    return this.dashboardService.getUserProfile(user.id);
  }

  @Get(route.dashboard.GETopoverview.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get dashboard overview (balances, yield, recent txns)' })
  async getOverview(@GetUser() user: any) {
    return this.dashboardService.getOverview(user.id);
  }

  @Put(route.dashboard.PUTsettingsUpdate.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update profile settings (legacy endpoint)' })
  async updateSettings(@GetUser() user: any, @Body() body: UpdateSettingsDto) {
    return this.dashboardService.updateSettings(user.id, body);
  }

  /**
   * Preferred profile update endpoint.
   * Accepts firstName, lastName, and/or a Cloudinary profilePicture URL.
   * The URL should come from a direct Cloudinary upload using credentials
   * returned by GET /api/dashboard/cloudinary/prepare.
   */
  @Patch(route.dashboard.PATCHprofileUpdate.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update profile (firstName / lastName / profilePicture URL)' })
  async updateProfile(@GetUser() user: any, @Body() body: UpdateProfileDto) {
    return this.dashboardService.updateProfile(user.id, body);
  }

  /**
   * Returns signed Cloudinary credentials valid for one direct browser upload.
   * Use the returned { signature, timestamp, apiKey, cloudName, folder } to POST
   * a file directly to https://api.cloudinary.com/v1_1/<cloudName>/image/upload,
   * then send the resulting secure_url to PATCH /api/dashboard/profile.
   */
  @Get(route.dashboard.GETcloudinaryPrepare.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get signed Cloudinary upload credentials' })
  async getCloudinaryCredentials() {
    return this.dashboardService.getCloudinaryCredentials();
  }
}

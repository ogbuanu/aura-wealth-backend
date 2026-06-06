import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { DatabaseModule } from './database/database.module';
import { NotificationModule } from './modules/notification/notification.module';
import { ActivityModule } from './modules/activity/activity.module';
import { AuthModule } from './modules/auth/auth.module';
import { KycModule } from './modules/kyc/kyc.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { FinanceModule } from './modules/finance/finance.module';
import { InvestmentModule } from './modules/investment/investment.module';
import { ReferralModule } from './modules/referral/referral.module';
import { CorsMiddleware } from './commons/middleware/cors.middleware';
import { AuthMiddleware } from './commons/middleware/auth.middleware';
import { getPrivateRoutes } from './commons/routes';

/**
 * Root application module.
 *
 * Middleware pipeline (applied in declaration order):
 *  1. CorsMiddleware  — sets CORS headers on every request.
 *  2. AuthMiddleware  — validates the Bearer JWT for all private routes.
 *     Private routes are declared in commons/routes/index.ts so there
 *     is a single source of truth for which endpoints require auth.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    DatabaseModule,
    NotificationModule,
    ActivityModule,
    AuthModule,
    KycModule,
    DashboardModule,
    FinanceModule,
    InvestmentModule,
    ReferralModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(CorsMiddleware)
      .forRoutes({ path: '*', method: RequestMethod.ALL });

    const privateRoutes = getPrivateRoutes().map((r) => ({
      path: r.path,
      method: r.method,
    }));

    consumer.apply(AuthMiddleware).forRoutes(...privateRoutes);
  }
}

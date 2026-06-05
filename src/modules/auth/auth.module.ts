import { Module } from '@nestjs/common';
import { UserModule } from '../user/user.module';
import { AuthController } from './controllers/auth.controller';

/**
 * AuthModule is a thin HTTP layer.
 *
 * It owns the AuthController (route handlers) but delegates all business
 * logic to AuthService, which lives in UserModule. This keeps the HTTP
 * concerns (routing, Swagger docs, DTO binding) separate from auth logic.
 *
 * No providers are declared here — AuthService is imported transitively
 * through UserModule.
 */
@Module({
  imports: [UserModule],
  controllers: [AuthController],
})
export class AuthModule {}

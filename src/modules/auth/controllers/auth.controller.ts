import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from '../services/auth.service';
import { SignupDto } from '../dtos/signup.dto';
import { SigninDto } from '../dtos/signin.dto';
import { Verify2faDto } from '../dtos/verify-2fa.dto';
import { GetUser } from '../../../commons/decorators/get-user.decorator';
import { route } from '../../../commons/routes';

@ApiTags('Auth')
@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post(route.auth.POSTsignup.path)
  async signup(@Body() body: SignupDto) {
    return this.authService.signup(body);
  }

  @Post(route.auth.POSTsignin.path)
  async signin(@Body() body: SigninDto) {
    return this.authService.signin(body);
  }

  @Post(route.auth.POST2faGenerate.path)
  async generate2fa(@GetUser() user: any) {
    return this.authService.generate2fa(user.id);
  }

  @Post(route.auth.POST2faVerify.path)
  async verify2fa(@GetUser() user: any, @Body() body: Verify2faDto) {
    return this.authService.verify2fa(user.id, body);
  }
}

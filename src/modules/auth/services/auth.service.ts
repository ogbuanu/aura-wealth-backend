import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { authenticator } = require('otplib');
import { REPOSITORY_KEYS, UserStatus } from '../../../commons/constants';
import { IResponse } from '../../../commons/interfaces';
import { successResponse, errorResponse } from '../../../commons/utils/helper';
import { Utils } from '../../../commons/utils';
import { UserRepository } from '../../user/repositories/user.repository';
import { ReferralProgressRepository } from '../../referral/repositories/referral-progress.repository';
import { SignupDto } from '../dtos/signup.dto';
import { SigninDto } from '../dtos/signin.dto';
import { Verify2faDto } from '../dtos/verify-2fa.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    @Inject(REPOSITORY_KEYS.USER_REPOSITORY)
    private readonly userRepository: UserRepository,
    @Inject(REPOSITORY_KEYS.REFERRAL_PROGRESS_REPOSITORY)
    private readonly referralProgressRepository: ReferralProgressRepository,
  ) {}

  async signup(dto: SignupDto): Promise<IResponse<any>> {
    try {
      const existing = await this.userRepository.fetchByField({ email: dto.email });
      if (existing) {
        return errorResponse(null, 'Email already registered');
      }

      let referredById: string | null = null;
      if (dto.referralCode) {
        const referrer = await this.userRepository.fetchByField({ referralCode: dto.referralCode });
        if (referrer) {
          referredById = referrer.id;
          await this.referralProgressRepository.incrementTotalInvited(referrer.id);
        }
      }

      const passwordHash = await bcrypt.hash(dto.password, 12);
      const referralCode = Utils.generateReferralCode();

      const user = await this.userRepository.createUser({
        email: dto.email,
        passwordHash,
        referralCode,
        referredById,
        status: UserStatus.ACTIVE,
      });

      await this.referralProgressRepository.createReferralProgress({
        userId: user.id,
        totalInvited: 0,
        qualifiedInvested: 0,
        rewardClaimed: false,
      });

      const token = this.jwtService.sign({ id: user.id, email: user.email });

      return successResponse(
        { token, referralCode: user.referralCode, userId: user.id },
        'Account created successfully',
      );
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Signup failed');
    }
  }

  async signin(dto: SigninDto): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ email: dto.email });
      if (!user) {
        return errorResponse(null, 'Invalid credentials');
      }

      if (user.status === UserStatus.FROZEN) {
        return errorResponse(null, 'Account is frozen. Contact support.');
      }

      const passwordMatch = await bcrypt.compare(dto.password, user.passwordHash);
      if (!passwordMatch) {
        return errorResponse(null, 'Invalid credentials');
      }

      const token = this.jwtService.sign({ id: user.id, email: user.email });

      return successResponse(
        {
          token,
          userId: user.id,
          email: user.email,
          is2FAEnabled: user.is2FAEnabled,
          firstName: user.firstName,
          lastName: user.lastName,
        },
        'Signed in successfully',
      );
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Signin failed');
    }
  }

  async generate2fa(userId: string): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ id: userId });
      if (!user) {
        return errorResponse(null, 'User not found');
      }

      const secret = authenticator.generateSecret();
      const otpauthUrl = authenticator.keyuri(user.email, 'AuraWealth', secret);

      await this.userRepository.updateByField({ id: userId }, { twoFactorSecret: secret });

      return successResponse(
        { secret, otpauthUrl },
        '2FA secret generated. Use otpauthUrl to generate a QR code.',
      );
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || '2FA generation failed');
    }
  }

  async verify2fa(userId: string, dto: Verify2faDto): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ id: userId });
      if (!user || !user.twoFactorSecret) {
        return errorResponse(null, 'No 2FA secret found. Generate one first.');
      }

      const isValid = authenticator.verify({ token: dto.code, secret: user.twoFactorSecret });
      if (!isValid) {
        return errorResponse(null, 'Invalid 2FA code');
      }

      await this.userRepository.updateByField({ id: userId }, { is2FAEnabled: true });

      return successResponse({ is2FAEnabled: true }, '2FA enabled successfully');
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || '2FA verification failed');
    }
  }
}

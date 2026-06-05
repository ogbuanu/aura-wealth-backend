# Auth Refactor + Notification Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `updatedAt` to all entities, relocate auth service into the user module with forgot/reset-password flows, wire up a BullMQ-backed notification module for transactional email, add all missing auth DTOs and routes, and prepare the auth controller for full frontend integration.

**Architecture:** `UserModule` owns `AuthService` (registration, sign-in, forgot-password, reset-password, 2FA) and imports `NotificationModule` for email queuing. `AuthModule` becomes a thin HTTP layer that imports `UserModule` and delegates all logic to `AuthService`. `NotificationModule` wraps `@nestjs/bullmq`, nodemailer, and an `EmailProcessor` that processes queued jobs.

**Tech Stack:** NestJS 11, TypeORM, BullMQ (`@nestjs/bullmq` + `bullmq`), Redis (for BullMQ), nodemailer, class-validator, @nestjs/swagger.

---

## File Map

### Created
| File | Role |
|---|---|
| `src/modules/user/user.module.ts` | NestJS module — exports `AuthService`, `UserProvider`, `ReferralProvider` |
| `src/modules/user/services/auth.service.ts` | All auth business logic (replaces `auth/services/auth.service.ts`) |
| `src/modules/notification/notification.module.ts` | BullMQ setup + exports `EmailService` |
| `src/modules/notification/services/email.service.ts` | Nodemailer transporter + queue injection |
| `src/modules/notification/processors/email.processor.ts` | BullMQ `@Processor('email')` — sends emails |
| `src/modules/auth/dtos/forgot-password.dto.ts` | `{ email }` DTO |
| `src/modules/auth/dtos/reset-password.dto.ts` | `{ token, newPassword }` DTO |

### Modified
| File | Change |
|---|---|
| `src/modules/user/entities/user.entity.ts` | Add `updatedAt`, `passwordResetToken`, `passwordResetExpiry` |
| `src/modules/finance/entities/deposit.entity.ts` | Add `updatedAt` |
| `src/modules/finance/entities/withdrawal.entity.ts` | Add `updatedAt` |
| `src/modules/investment/entities/investment.entity.ts` | Add `updatedAt` |
| `src/modules/kyc/entities/kyc.entity.ts` | Add `updatedAt` |
| `src/modules/referral/entities/referral-progress.entity.ts` | Add `updatedAt` |
| `src/modules/user/repositories/user.repository.ts` | Add `fetchByResetToken()` method |
| `src/commons/constants/index.ts` | Add `EMAIL_QUEUE` constant, `EmailJobType` enum |
| `src/commons/routes/index.ts` | Add `forgot-password`, `reset-password` routes; fix 2FA routes missing from `getPrivateRoutes()` |
| `src/modules/auth/auth.module.ts` | Import `UserModule` instead of providing `AuthService`/`UserProvider`/`ReferralProvider` directly; remove `JwtModule` (UserModule owns it) |
| `src/modules/auth/controllers/auth.controller.ts` | Add `forgotPassword` and `resetPassword` endpoints |
| `src/app.module.ts` | Import `NotificationModule` |

### Deleted
| File | Reason |
|---|---|
| `src/modules/auth/services/auth.service.ts` | Replaced by `src/modules/user/services/auth.service.ts` |

---

## Task 1: Add `updatedAt` to all entities + password reset fields to User

**Files:**
- Modify: `src/modules/user/entities/user.entity.ts`
- Modify: `src/modules/finance/entities/deposit.entity.ts`
- Modify: `src/modules/finance/entities/withdrawal.entity.ts`
- Modify: `src/modules/investment/entities/investment.entity.ts`
- Modify: `src/modules/kyc/entities/kyc.entity.ts`
- Modify: `src/modules/referral/entities/referral-progress.entity.ts`

- [ ] **Step 1: Update `user.entity.ts`**

Replace the full file content:

```typescript
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { UserStatus } from '../../../commons/constants';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', unique: true })
  @Index()
  email: string;

  @Column({ type: 'varchar' })
  passwordHash: string;

  @Column({ type: 'varchar', nullable: true })
  firstName: string;

  @Column({ type: 'varchar', nullable: true })
  lastName: string;

  @Column({ type: 'varchar', nullable: true })
  profilePicture: string;

  @Column({ type: 'varchar', unique: true })
  @Index()
  referralCode: string;

  @Column({ type: 'uuid', nullable: true })
  referredById: string;

  @Column({ type: 'boolean', default: false })
  is2FAEnabled: boolean;

  @Column({ type: 'varchar', nullable: true })
  twoFactorSecret: string;

  @Column({ type: 'varchar', nullable: true })
  passwordResetToken: string | null;

  @Column({ type: 'timestamp', nullable: true })
  passwordResetExpiry: Date | null;

  @Column({ type: 'varchar', default: UserStatus.ACTIVE })
  status: UserStatus;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt: Date;
}
```

- [ ] **Step 2: Update `deposit.entity.ts`**

Add `UpdateDateColumn` import and column after `createdAt`:

```typescript
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { DepositAsset, DepositStatus } from '../../../commons/constants';
import { User } from '../../user/entities/user.entity';

@Entity('deposits')
export class Deposit {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'decimal', precision: 18, scale: 8 })
  amount: number;

  @Column({ type: 'varchar' })
  asset: DepositAsset;

  @Column({ type: 'varchar', default: 'BNB_CHAIN_BEP20' })
  network: string;

  @Column({ type: 'varchar' })
  userOriginWallet: string;

  @Column({ type: 'varchar' })
  platformDepositWallet: string;

  @Column({ type: 'varchar', nullable: true, unique: true })
  txHash: string;

  @Column({ type: 'varchar', default: DepositStatus.INTAKE })
  status: DepositStatus;

  @Column({ type: 'integer', default: 0 })
  blockConfirmations: number;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt: Date;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;
}
```

- [ ] **Step 3: Update `withdrawal.entity.ts`**

```typescript
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { WithdrawalStatus } from '../../../commons/constants';
import { User } from '../../user/entities/user.entity';

@Entity('withdrawals')
export class Withdrawal {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'decimal', precision: 18, scale: 8 })
  amount: number;

  @Column({ type: 'varchar' })
  destinationAddress: string;

  @Column({ type: 'varchar', default: WithdrawalStatus.PENDING_REVIEW })
  status: WithdrawalStatus;

  @Column({ type: 'varchar', nullable: true, unique: true })
  txHash: string;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt: Date;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;
}
```

- [ ] **Step 4: Update `investment.entity.ts`**

```typescript
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { InvestmentStatus } from '../../../commons/constants';
import { User } from '../../user/entities/user.entity';

@Entity('investments')
export class Investment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar' })
  packageName: string;

  @Column({ type: 'decimal', precision: 18, scale: 8 })
  amount: number;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  targetRoi: number;

  @Column({ type: 'varchar', default: InvestmentStatus.ACTIVE })
  status: InvestmentStatus;

  @Column({ type: 'timestamp' })
  unlockAt: Date;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt: Date;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;
}
```

- [ ] **Step 5: Update `kyc.entity.ts`**

```typescript
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
  OneToOne,
} from 'typeorm';
import { KycStatus, KycDocumentType } from '../../../commons/constants';
import { User } from '../../user/entities/user.entity';

@Entity('kyc')
export class Kyc {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', unique: true })
  userId: string;

  @Column({ type: 'date' })
  dob: string;

  @Column({ type: 'varchar' })
  country: string;

  @Column({ type: 'varchar' })
  documentType: KycDocumentType;

  @Column({ type: 'varchar' })
  documentUrl: string;

  @Column({ type: 'varchar', default: KycStatus.UNVERIFIED })
  status: KycStatus;

  @Column({ type: 'varchar', nullable: true })
  rejectionReason: string;

  @Column({ type: 'varchar', nullable: true })
  firstName: string;

  @Column({ type: 'varchar', nullable: true })
  lastName: string;

  @CreateDateColumn({ type: 'timestamp' })
  submittedAt: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt: Date;

  @OneToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;
}
```

- [ ] **Step 6: Update `referral-progress.entity.ts`**

```typescript
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';

@Entity('referral_progress')
export class ReferralProgress {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', unique: true })
  userId: string;

  @Column({ type: 'integer', default: 0 })
  totalInvited: number;

  @Column({ type: 'integer', default: 0 })
  qualifiedInvested: number;

  @Column({ type: 'boolean', default: false })
  rewardClaimed: boolean;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt: Date;

  @OneToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;
}
```

- [ ] **Step 7: Verify TypeScript compilation**

```bash
cd aura-wealth-backend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 8: Commit**

```bash
git add src/modules/user/entities/user.entity.ts \
        src/modules/finance/entities/deposit.entity.ts \
        src/modules/finance/entities/withdrawal.entity.ts \
        src/modules/investment/entities/investment.entity.ts \
        src/modules/kyc/entities/kyc.entity.ts \
        src/modules/referral/entities/referral-progress.entity.ts
git commit -m "feat: add updatedAt to all entities and password reset fields to User"
```

---

## Task 2: Install New Packages

**Note:** BullMQ requires a running Redis instance. Add `REDIS_HOST` and `REDIS_PORT` to your `.env`. For local dev, `REDIS_HOST=localhost` and `REDIS_PORT=6379`.

- [ ] **Step 1: Install dependencies**

```bash
cd aura-wealth-backend && npm install @nestjs/bullmq bullmq nodemailer && npm install --save-dev @types/nodemailer
```

Expected: packages installed with no peer dependency errors.

- [ ] **Step 2: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: install bullmq, nodemailer packages"
```

---

## Task 3: Update Constants and Routes

**Files:**
- Modify: `src/commons/constants/index.ts`
- Modify: `src/commons/routes/index.ts`

- [ ] **Step 1: Add email queue constants to `constants/index.ts`**

Append to the end of the file:

```typescript
export const EMAIL_QUEUE = 'email';

export enum EmailJobType {
  FORGOT_PASSWORD = 'forgot-password',
}
```

Full file after edit:

```typescript
export const REPOSITORY_KEYS = {
  DATA_SOURCE: 'DATA_SOURCE',
  USER_REPOSITORY: 'USER_REPOSITORY',
  KYC_REPOSITORY: 'KYC_REPOSITORY',
  DEPOSIT_REPOSITORY: 'DEPOSIT_REPOSITORY',
  INVESTMENT_REPOSITORY: 'INVESTMENT_REPOSITORY',
  WITHDRAWAL_REPOSITORY: 'WITHDRAWAL_REPOSITORY',
  REFERRAL_PROGRESS_REPOSITORY: 'REFERRAL_PROGRESS_REPOSITORY',
};

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  FROZEN = 'FROZEN',
}

export enum KycStatus {
  UNVERIFIED = 'UNVERIFIED',
  PENDING = 'PENDING',
  VERIFIED = 'VERIFIED',
  REJECTED = 'REJECTED',
}

export enum KycDocumentType {
  PASSPORT = 'PASSPORT',
  NATIONAL_ID = 'NATIONAL_ID',
}

export enum DepositAsset {
  USDT = 'USDT',
  USDC = 'USDC',
}

export enum DepositStatus {
  INTAKE = 'INTAKE',
  PENDING_BLOCKCHAIN = 'PENDING_BLOCKCHAIN',
  CONFIRMED = 'CONFIRMED',
  FAILED = 'FAILED',
}

export enum InvestmentStatus {
  ACTIVE = 'ACTIVE',
  MATURED = 'MATURED',
  REINVESTED = 'REINVESTED',
  WITHDRAWN = 'WITHDRAWN',
}

export enum WithdrawalStatus {
  PENDING_REVIEW = 'PENDING_REVIEW',
  AUTHORIZED = 'AUTHORIZED',
  REJECTED = 'REJECTED',
  PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
}

export enum ClaimOption {
  WITHDRAW_TO_BALANCE = 'WITHDRAW_TO_BALANCE',
  REINVEST_SWEET_DEAL = 'REINVEST_SWEET_DEAL',
}

export const EMAIL_QUEUE = 'email';

export enum EmailJobType {
  FORGOT_PASSWORD = 'forgot-password',
}
```

- [ ] **Step 2: Update `routes/index.ts`**

Add `forgotPassword` and `resetPassword` routes to `route.auth`. Also add the two 2FA routes to `getPrivateRoutes()` — they call `@GetUser()` which requires auth middleware but were missing from private routes (bug).

```typescript
import { RequestMethod } from '@nestjs/common';

export type RouteType = {
  name: string;
  path: string;
  method: RequestMethod;
};

export const route = {
  auth: {
    POSTsignup:          { name: 'POSTsignup',          path: 'api/auth/signup',             method: RequestMethod.POST },
    POSTsignin:          { name: 'POSTsignin',           path: 'api/auth/signin',             method: RequestMethod.POST },
    POST2faGenerate:     { name: 'POST2faGenerate',      path: 'api/auth/2fa/generate',       method: RequestMethod.POST },
    POST2faVerify:       { name: 'POST2faVerify',        path: 'api/auth/2fa/verify',         method: RequestMethod.POST },
    POSTforgotPassword:  { name: 'POSTforgotPassword',  path: 'api/auth/forgot-password',    method: RequestMethod.POST },
    POSTresetPassword:   { name: 'POSTresetPassword',   path: 'api/auth/reset-password',     method: RequestMethod.POST },
  },
  kyc: {
    GETstatus:   { name: 'GETstatus',   path: 'api/kyc/status',  method: RequestMethod.GET  },
    POSTsubmit:  { name: 'POSTsubmit',  path: 'api/kyc/submit',  method: RequestMethod.POST },
  },
  dashboard: {
    GETopoverview:      { name: 'GETopoverview',      path: 'api/dashboard/overview',        method: RequestMethod.GET },
    PUTsettingsUpdate:  { name: 'PUTsettingsUpdate',  path: 'api/dashboard/settings/update', method: RequestMethod.PUT },
  },
  finance: {
    POSTdepositStep1:   { name: 'POSTdepositStep1',   path: 'api/finance/deposit/step1-intake',   method: RequestMethod.POST },
    POSTdepositStep2:   { name: 'POSTdepositStep2',   path: 'api/finance/deposit/step2-confirm',  method: RequestMethod.POST },
    GETdepositHistory:  { name: 'GETdepositHistory',  path: 'api/finance/deposit/history',        method: RequestMethod.GET  },
    POSTwithdraw:       { name: 'POSTwithdraw',        path: 'api/finance/withdraw',               method: RequestMethod.POST },
  },
  investment: {
    POSTallocate:      { name: 'POSTallocate',      path: 'api/investments/allocate',      method: RequestMethod.POST },
    POSTclaimOptions:  { name: 'POSTclaimOptions',  path: 'api/investments/claim-options', method: RequestMethod.POST },
  },
  referral: {
    GETstats:           { name: 'GETstats',           path: 'api/referrals/stats',           method: RequestMethod.GET  },
    POSTclaimMilestone: { name: 'POSTclaimMilestone', path: 'api/referrals/claim-milestone', method: RequestMethod.POST },
  },
};

export function getPrivateRoutes(): RouteType[] {
  return [
    route.auth.POST2faGenerate,
    route.auth.POST2faVerify,
    ...Object.values(route.kyc),
    ...Object.values(route.dashboard),
    ...Object.values(route.finance),
    ...Object.values(route.investment),
    ...Object.values(route.referral),
  ];
}
```

- [ ] **Step 3: Verify TypeScript compilation**

```bash
cd aura-wealth-backend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/commons/constants/index.ts src/commons/routes/index.ts
git commit -m "feat: add email queue constants, forgot/reset-password routes, fix 2FA private route guard"
```

---

## Task 4: Create Notification Module

**Files:**
- Create: `src/modules/notification/notification.module.ts`
- Create: `src/modules/notification/services/email.service.ts`
- Create: `src/modules/notification/processors/email.processor.ts`

- [ ] **Step 1: Create `email.service.ts`**

```typescript
// src/modules/notification/services/email.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { EMAIL_QUEUE, EmailJobType } from '../../../commons/constants';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  readonly transporter: nodemailer.Transporter;

  constructor(
    @InjectQueue(EMAIL_QUEUE) private readonly emailQueue: Queue,
    private readonly configService: ConfigService,
  ) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST', 'smtp.gmail.com'),
      port: this.configService.get<number>('SMTP_PORT', 587),
      secure: this.configService.get<string>('SMTP_SECURE', 'false') === 'true',
      auth: {
        user: this.configService.get<string>('SMTP_USER'),
        pass: this.configService.get<string>('SMTP_PASS'),
      },
    });
  }

  async sendMail(options: nodemailer.SendMailOptions): Promise<void> {
    await this.transporter.sendMail(options);
  }

  async queueForgotPasswordEmail(to: string, token: string, firstName?: string): Promise<void> {
    await this.emailQueue.add(
      EmailJobType.FORGOT_PASSWORD,
      { to, token, firstName },
      { attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
    );
    this.logger.log(`Queued forgot-password email to ${to}`);
  }
}
```

- [ ] **Step 2: Create `email.processor.ts`**

```typescript
// src/modules/notification/processors/email.processor.ts
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import { EMAIL_QUEUE, EmailJobType } from '../../../commons/constants';
import { EmailService } from '../services/email.service';

@Processor(EMAIL_QUEUE)
export class EmailProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  async process(job: Job): Promise<void> {
    this.logger.log(`Processing email job: ${job.name} (id=${job.id})`);

    if (job.name === EmailJobType.FORGOT_PASSWORD) {
      const { to, token, firstName } = job.data as { to: string; token: string; firstName?: string };
      const frontendUrl = this.configService.get<string>('FRONTEND_URL', 'http://localhost:3001');
      const resetLink = `${frontendUrl}/reset-password?token=${token}`;
      const fromAddress = this.configService.get<string>('SMTP_FROM', 'noreply@aurawealth.io');

      await this.emailService.sendMail({
        from: `"Aura Wealth" <${fromAddress}>`,
        to,
        subject: 'Reset Your Password — Aura Wealth',
        html: `
          <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
            <h2>Password Reset Request</h2>
            <p>Hi ${firstName || 'there'},</p>
            <p>We received a request to reset your Aura Wealth password. Click the button below to choose a new password. This link expires in <strong>1 hour</strong>.</p>
            <p style="margin: 32px 0;">
              <a href="${resetLink}" style="background:#10b981;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">
                Reset Password
              </a>
            </p>
            <p>If you didn't request this, you can safely ignore this email.</p>
            <hr style="margin-top:32px;border:none;border-top:1px solid #e5e7eb;" />
            <p style="font-size:12px;color:#6b7280;">Aura Wealth — Crypto Yield Investment Platform</p>
          </div>
        `,
      });

      this.logger.log(`Sent forgot-password email to ${to}`);
    }
  }
}
```

- [ ] **Step 3: Create `notification.module.ts`**

```typescript
// src/modules/notification/notification.module.ts
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EMAIL_QUEUE } from '../../commons/constants';
import { EmailService } from './services/email.service';
import { EmailProcessor } from './processors/email.processor';

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('REDIS_HOST', 'localhost'),
          port: config.get<number>('REDIS_PORT', 6379),
        },
      }),
    }),
    BullModule.registerQueue({ name: EMAIL_QUEUE }),
  ],
  providers: [EmailService, EmailProcessor],
  exports: [EmailService],
})
export class NotificationModule {}
```

- [ ] **Step 4: Verify TypeScript compilation**

```bash
cd aura-wealth-backend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/modules/notification/
git commit -m "feat: create NotificationModule with BullMQ email queue and nodemailer processor"
```

---

## Task 5: Add `fetchByResetToken` to UserRepository

**Files:**
- Modify: `src/modules/user/repositories/user.repository.ts`

- [ ] **Step 1: Add method**

```typescript
// src/modules/user/repositories/user.repository.ts
import { Injectable } from '@nestjs/common';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { ITransactionOptionalParams } from '../../../commons/interfaces';

@Injectable()
export class UserRepository extends Repository<User> {
  constructor(private readonly dataSource: DataSource) {
    super(User, dataSource.createEntityManager());
  }

  async createUser(data: Partial<User>, options?: Partial<ITransactionOptionalParams>): Promise<User> {
    if (options?.manager) {
      const entity = options.manager.create(User, data);
      return options.manager.save(User, entity);
    }
    const entity = this.create(data);
    return this.save(entity);
  }

  async fetchByField(fields: FindOptionsWhere<User>): Promise<User | null> {
    return this.findOne({ where: fields });
  }

  async fetchByResetToken(token: string): Promise<User | null> {
    return this.findOne({ where: { passwordResetToken: token } });
  }

  async updateByField(fields: FindOptionsWhere<User>, data: Partial<User>): Promise<void> {
    await this.update(fields, data);
  }
}
```

- [ ] **Step 2: Verify TypeScript compilation**

```bash
cd aura-wealth-backend && npx tsc --noEmit
```

- [ ] **Step 3: Commit**

```bash
git add src/modules/user/repositories/user.repository.ts
git commit -m "feat: add fetchByResetToken to UserRepository"
```

---

## Task 6: Create Auth DTOs for Forgot/Reset Password

**Files:**
- Create: `src/modules/auth/dtos/forgot-password.dto.ts`
- Create: `src/modules/auth/dtos/reset-password.dto.ts`

- [ ] **Step 1: Create `forgot-password.dto.ts`**

```typescript
// src/modules/auth/dtos/forgot-password.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty } from 'class-validator';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;
}
```

- [ ] **Step 2: Create `reset-password.dto.ts`**

```typescript
// src/modules/auth/dtos/reset-password.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @ApiProperty({ description: 'Reset token received via email' })
  @IsString()
  @IsNotEmpty()
  token: string;

  @ApiProperty({ description: 'New password (minimum 8 characters)' })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  newPassword: string;
}
```

- [ ] **Step 3: Commit**

```bash
git add src/modules/auth/dtos/forgot-password.dto.ts src/modules/auth/dtos/reset-password.dto.ts
git commit -m "feat: add ForgotPasswordDto and ResetPasswordDto"
```

---

## Task 7: Create Auth Service in User Module

**Files:**
- Create: `src/modules/user/services/auth.service.ts`

This service consolidates everything from the existing `auth/services/auth.service.ts` and adds `forgotPassword` and `resetPassword`.

- [ ] **Step 1: Create `src/modules/user/services/auth.service.ts`**

```typescript
// src/modules/user/services/auth.service.ts
import { randomBytes } from 'crypto';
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
import { EmailService } from '../../notification/services/email.service';
import { UserRepository } from '../repositories/user.repository';
import { ReferralProgressRepository } from '../../referral/repositories/referral-progress.repository';
import { SignupDto } from '../../auth/dtos/signup.dto';
import { SigninDto } from '../../auth/dtos/signin.dto';
import { Verify2faDto } from '../../auth/dtos/verify-2fa.dto';
import { ForgotPasswordDto } from '../../auth/dtos/forgot-password.dto';
import { ResetPasswordDto } from '../../auth/dtos/reset-password.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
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

  async forgotPassword(dto: ForgotPasswordDto): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ email: dto.email });

      // Always return success to prevent email enumeration
      if (!user) {
        return successResponse(null, 'If that email is registered, a reset link has been sent.');
      }

      const resetToken = randomBytes(32).toString('hex');
      const expiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await this.userRepository.updateByField(
        { id: user.id },
        { passwordResetToken: resetToken, passwordResetExpiry: expiry },
      );

      await this.emailService.queueForgotPasswordEmail(user.email, resetToken, user.firstName);

      return successResponse(null, 'If that email is registered, a reset link has been sent.');
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Forgot password request failed');
    }
  }

  async resetPassword(dto: ResetPasswordDto): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByResetToken(dto.token);

      if (!user || !user.passwordResetExpiry || new Date() > user.passwordResetExpiry) {
        return errorResponse(null, 'Invalid or expired reset token');
      }

      const passwordHash = await bcrypt.hash(dto.newPassword, 12);

      await this.userRepository.updateByField(
        { id: user.id },
        { passwordHash, passwordResetToken: null, passwordResetExpiry: null },
      );

      return successResponse(null, 'Password reset successfully. Please sign in with your new password.');
    } catch (error: any) {
      this.logger.debug(error);
      return errorResponse(error, error.message || 'Password reset failed');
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
```

- [ ] **Step 2: Verify TypeScript compilation**

```bash
cd aura-wealth-backend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/modules/user/services/auth.service.ts
git commit -m "feat: create AuthService in user module with forgot-password and reset-password"
```

---

## Task 8: Create UserModule

**Files:**
- Create: `src/modules/user/user.module.ts`

- [ ] **Step 1: Create `user.module.ts`**

```typescript
// src/modules/user/user.module.ts
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DatabaseModule } from '../../database/database.module';
import { NotificationModule } from '../notification/notification.module';
import { AuthService } from './services/auth.service';
import UserProvider from './providers/user.provider';
import ReferralProvider from '../referral/providers/referral.provider';

@Module({
  imports: [
    DatabaseModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET'),
        signOptions: { expiresIn: config.get<string>('JWT_EXPIRES_IN', '7d') as any },
      }),
    }),
    NotificationModule,
  ],
  providers: [AuthService, UserProvider, ReferralProvider],
  exports: [AuthService, UserProvider, ReferralProvider],
})
export class UserModule {}
```

- [ ] **Step 2: Verify TypeScript compilation**

```bash
cd aura-wealth-backend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/modules/user/user.module.ts
git commit -m "feat: create UserModule"
```

---

## Task 9: Update AuthModule and AuthController

**Files:**
- Modify: `src/modules/auth/auth.module.ts`
- Modify: `src/modules/auth/controllers/auth.controller.ts`
- Delete: `src/modules/auth/services/auth.service.ts`

- [ ] **Step 1: Replace `auth.module.ts`**

AuthModule now imports UserModule and re-exports `AuthService` for any module that still needs it.

```typescript
// src/modules/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { UserModule } from '../user/user.module';
import { AuthController } from './controllers/auth.controller';

@Module({
  imports: [UserModule],
  controllers: [AuthController],
  exports: [],
})
export class AuthModule {}
```

- [ ] **Step 2: Replace `auth.controller.ts`**

Add `forgotPassword` and `resetPassword` endpoints. Both are public (not in `getPrivateRoutes()`).

```typescript
// src/modules/auth/controllers/auth.controller.ts
import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService } from '../../user/services/auth.service';
import { SignupDto } from '../dtos/signup.dto';
import { SigninDto } from '../dtos/signin.dto';
import { Verify2faDto } from '../dtos/verify-2fa.dto';
import { ForgotPasswordDto } from '../dtos/forgot-password.dto';
import { ResetPasswordDto } from '../dtos/reset-password.dto';
import { GetUser } from '../../../commons/decorators/get-user.decorator';
import { route } from '../../../commons/routes';

@ApiTags('Auth')
@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post(route.auth.POSTsignup.path)
  @ApiOperation({ summary: 'Register a new account' })
  async signup(@Body() body: SignupDto) {
    return this.authService.signup(body);
  }

  @Post(route.auth.POSTsignin.path)
  @ApiOperation({ summary: 'Sign in with email and password' })
  async signin(@Body() body: SigninDto) {
    return this.authService.signin(body);
  }

  @Post(route.auth.POST2faGenerate.path)
  @ApiOperation({ summary: 'Generate a 2FA secret (requires auth)' })
  async generate2fa(@GetUser() user: any) {
    return this.authService.generate2fa(user.id);
  }

  @Post(route.auth.POST2faVerify.path)
  @ApiOperation({ summary: 'Verify a TOTP code and enable 2FA (requires auth)' })
  async verify2fa(@GetUser() user: any, @Body() body: Verify2faDto) {
    return this.authService.verify2fa(user.id, body);
  }

  @Post(route.auth.POSTforgotPassword.path)
  @ApiOperation({ summary: 'Request a password reset email' })
  async forgotPassword(@Body() body: ForgotPasswordDto) {
    return this.authService.forgotPassword(body);
  }

  @Post(route.auth.POSTresetPassword.path)
  @ApiOperation({ summary: 'Reset password using token from email' })
  async resetPassword(@Body() body: ResetPasswordDto) {
    return this.authService.resetPassword(body);
  }
}
```

- [ ] **Step 3: Delete the old auth service file**

```bash
rm aura-wealth-backend/src/modules/auth/services/auth.service.ts
rmdir aura-wealth-backend/src/modules/auth/services 2>/dev/null || true
```

- [ ] **Step 4: Verify TypeScript compilation**

```bash
cd aura-wealth-backend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/modules/auth/auth.module.ts src/modules/auth/controllers/auth.controller.ts
git rm src/modules/auth/services/auth.service.ts
git commit -m "refactor: move AuthService to UserModule, add forgot/reset-password to AuthController"
```

---

## Task 10: Register NotificationModule in AppModule

**Files:**
- Modify: `src/app.module.ts`

- [ ] **Step 1: Update `app.module.ts`**

```typescript
// src/app.module.ts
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
import { AuthModule } from './modules/auth/auth.module';
import { KycModule } from './modules/kyc/kyc.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { FinanceModule } from './modules/finance/finance.module';
import { InvestmentModule } from './modules/investment/investment.module';
import { ReferralModule } from './modules/referral/referral.module';
import { CorsMiddleware } from './commons/middleware/cors.middleware';
import { AuthMiddleware } from './commons/middleware/auth.middleware';
import { getPrivateRoutes } from './commons/routes';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    DatabaseModule,
    NotificationModule,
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
    consumer.apply(CorsMiddleware).forRoutes({ path: '*', method: RequestMethod.ALL });

    const privateRoutes = getPrivateRoutes().map((r) => ({
      path: r.path,
      method: r.method,
    }));

    consumer.apply(AuthMiddleware).forRoutes(...privateRoutes);
  }
}
```

- [ ] **Step 2: Verify TypeScript compilation**

```bash
cd aura-wealth-backend && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/app.module.ts
git commit -m "feat: register NotificationModule in AppModule"
```

---

## Task 11: Final Environment Variables Checklist

Before starting the server, ensure these env vars are set in `.env`:

```bash
# Database (existing)
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASS=postgres
DB_NAME=aura_wealth

# JWT (existing)
JWT_SECRET=your-super-secret-key
JWT_EXPIRES_IN=7d

# Redis (new — required for BullMQ)
REDIS_HOST=localhost
REDIS_PORT=6379

# SMTP (new — for email sending)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-gmail@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=noreply@aurawealth.io

# Frontend URL (new — used in reset-password email link)
FRONTEND_URL=http://localhost:3001
```

- [ ] **Step 1: Verify server starts cleanly**

```bash
cd aura-wealth-backend && npm run start:dev
```

Expected output includes:
```
Aura Wealth API running on http://localhost:3000
Swagger docs at http://localhost:3000/api/docs
```

No `Cannot find module` or `Nest could not find` errors in the output.

- [ ] **Step 2: Verify all 6 auth endpoints appear in Swagger**

Open `http://localhost:3000/api/docs` and confirm the **Auth** section shows:
- `POST /api/auth/signup`
- `POST /api/auth/signin`
- `POST /api/auth/2fa/generate`
- `POST /api/auth/2fa/verify`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`

- [ ] **Step 3: Note on database migration**

The new entity columns (`updatedAt`, `passwordResetToken`, `passwordResetExpiry`) won't be created automatically because `synchronize: false` is set in `data-source.ts`. For local development, temporarily set `synchronize: true` in `data-source.ts` while the schema is still fluid, or generate a migration:

```bash
cd aura-wealth-backend && npx typeorm migration:generate src/database/migrations/AddUpdatedAtAndPasswordReset -d src/database/data-source.ts && npx typeorm migration:run -d src/database/data-source.ts
```

---

## Self-Review

### Spec Coverage Check

| Requirement | Covered by |
|---|---|
| `updatedAt` on all entities | Task 1 |
| Auth service in user module | Task 7 + 8 |
| Registration (signup) | Task 7 — `signup()` |
| Sign-in | Task 7 — `signin()` |
| Forgot password | Task 7 — `forgotPassword()` |
| Reset password | Task 7 — `resetPassword()` |
| Email sender setup | Task 4 — nodemailer + EmailService |
| Notification module | Task 4 |
| BullMQ for job queuing | Task 4 — BullModule + EmailProcessor |
| Class validators on all DTOs | Existing DTOs already validated; Task 6 adds ForgotPasswordDto + ResetPasswordDto |
| Auth controller with all endpoints | Task 9 |
| Endpoints ready for integration | Task 11 — Swagger verification |

### Potential Issues
- **Redis must be running** before `npm run start:dev`, otherwise BullMQ worker fails to connect.
- **`synchronize: false`** means entity column additions require a migration or temporary `synchronize: true` in dev.
- The old `src/modules/auth/services/auth.service.ts` is deleted in Task 9. Any other module that imported it directly (none currently do) would break — verify with `grep -r "auth/services/auth.service" src/` before deleting.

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

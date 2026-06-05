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

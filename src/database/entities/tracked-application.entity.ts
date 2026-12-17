import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';
import { ApplicationStatusHistoryEntity } from './application-status-history.entity';

@Entity('tracked_applications')
@Index(['userId', 'updatedAt'])
export class TrackedApplicationEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'application_date', type: 'date' })
  applicationDate!: string;

  @Column({ length: 160 })
  company!: string;

  @Column({ name: 'cv_version', length: 120 })
  cvVersion!: string;

  @Column({ name: 'job_title', length: 160 })
  jobTitle!: string;

  @Column({ type: 'text', default: '' })
  notes!: string;

  @Column({ length: 20 })
  status!: string;

  @OneToMany(
    () => ApplicationStatusHistoryEntity,
    (history) => history.application,
    {
      cascade: true,
    },
  )
  history!: ApplicationStatusHistoryEntity[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}

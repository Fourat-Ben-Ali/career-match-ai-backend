import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TrackedApplicationEntity } from './tracked-application.entity';

@Entity('application_status_history')
export class ApplicationStatusHistoryEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(
    () => TrackedApplicationEntity,
    (application) => application.history,
    {
      onDelete: 'CASCADE',
    },
  )
  @JoinColumn({ name: 'application_id' })
  application!: TrackedApplicationEntity;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @Column({ name: 'from_status', type: 'varchar', length: 20, nullable: true })
  fromStatus!: string | null;

  @Column({ name: 'to_status', length: 20 })
  toStatus!: string;

  @CreateDateColumn({ name: 'changed_at', type: 'timestamptz' })
  changedAt!: Date;
}

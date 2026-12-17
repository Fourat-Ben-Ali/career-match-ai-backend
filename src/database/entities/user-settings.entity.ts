import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';

@Entity('user_settings')
export class UserSettingsEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @OneToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId!: string;

  @Column({ length: 10, default: 'en' })
  language!: string;

  @Column({
    name: 'default_template_id',
    length: 100,
    default: 'builtin-modern-minimal',
  })
  defaultTemplateId!: string;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  notifications!: Record<string, boolean>;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  privacy!: Record<string, boolean>;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}

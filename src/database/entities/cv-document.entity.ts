import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';

import type { Extraction } from '../../cv/cv-facts';
@Entity('cv_documents')
export class CvDocumentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'file_name', length: 255 })
  fileName!: string;

  @Column({ name: 'content_type', length: 100 })
  contentType!: string;

  @Column({ name: 'file_size' })
  fileSize!: number;

  @Column({ type: 'bytea' })
  content!: Buffer;

  @Column({ type: 'jsonb', nullable: true })
  corrections!: Record<string, unknown> | null;

  @Column({ type: 'jsonb', nullable: true, select: false })
  extraction!: Extraction | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

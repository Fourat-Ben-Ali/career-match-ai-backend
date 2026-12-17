import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('job_opportunities')
export class JobOpportunityEntity {
  @PrimaryColumn({ length: 120 })
  id!: string;

  @Column({ type: 'jsonb' })
  data!: Record<string, unknown>;

  @Column({ name: 'is_sample', default: true })
  isSample!: boolean;
}

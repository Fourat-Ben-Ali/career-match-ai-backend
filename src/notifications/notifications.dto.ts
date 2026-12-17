import { IsBoolean, IsIn } from 'class-validator';

export class NotificationPreferencesDto {
  @IsBoolean()
  job!: boolean;

  @IsBoolean()
  discovery!: boolean;

  @IsBoolean()
  cv!: boolean;

  @IsBoolean()
  application!: boolean;
}

export class NotificationListQuery {
  @IsIn(['all', 'unread'])
  status: 'all' | 'unread' = 'all';
}

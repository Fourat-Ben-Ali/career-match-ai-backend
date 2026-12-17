import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { NotificationEntity } from '../database/entities/notification.entity';
import { UserSettingsEntity } from '../database/entities/user-settings.entity';
import type {
  NotificationListQuery,
  NotificationPreferencesDto,
} from './notifications.dto';

type NotificationCategory = 'job' | 'discovery' | 'cv' | 'application';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(NotificationEntity)
    private readonly notifications: Repository<NotificationEntity>,
    @InjectRepository(UserSettingsEntity)
    private readonly settings: Repository<UserSettingsEntity>,
  ) {}

  async list(userId: string, query: NotificationListQuery) {
    const where =
      query.status === 'unread' ? { userId, readAt: IsNull() } : { userId };
    const [items, total, unreadCount] = await Promise.all([
      this.notifications.find({
        order: { createdAt: 'DESC' },
        take: 50,
        where,
      }),
      this.notifications.count({ where }),
      this.notifications.count({ where: { userId, readAt: IsNull() } }),
    ]);
    return { items, total, unreadCount };
  }

  async markRead(userId: string, id: string): Promise<{ success: true }> {
    const notification = await this.notifications.findOneBy({ id, userId });
    if (!notification) {
      throw new NotFoundException('Notification not found.');
    }
    notification.readAt ??= new Date();
    await this.notifications.save(notification);
    return { success: true };
  }

  async markAllRead(userId: string): Promise<{ success: true }> {
    await this.notifications.update(
      { userId, readAt: IsNull() },
      { readAt: new Date() },
    );
    return { success: true };
  }

  async getPreferences(userId: string) {
    const settings = await this.getOrCreateSettings(userId);
    return this.withPreferenceDefaults(settings.notifications);
  }

  async updatePreferences(userId: string, dto: NotificationPreferencesDto) {
    const settings = await this.getOrCreateSettings(userId);
    settings.notifications = { ...dto };
    await this.settings.save(settings);
    return settings.notifications;
  }

  async createIfEnabled(
    userId: string,
    category: NotificationCategory,
    title: string,
    message: string,
  ): Promise<void> {
    const settings = await this.settings.findOneBy({ userId });
    if (settings?.notifications[category] === false) {
      return;
    }
    await this.notifications.save(
      this.notifications.create({
        category,
        message,
        readAt: null,
        title,
        userId,
      }),
    );
  }

  private async getOrCreateSettings(
    userId: string,
  ): Promise<UserSettingsEntity> {
    let settings = await this.settings.findOneBy({ userId });
    if (!settings) {
      settings = this.settings.create({ userId });
      settings = await this.settings.save(settings);
    }
    return settings;
  }

  private withPreferenceDefaults(
    saved: Record<string, boolean>,
  ): NotificationPreferencesDto {
    return {
      application: saved.application ?? true,
      cv: saved.cv ?? true,
      discovery: saved.discovery ?? true,
      job: saved.job ?? true,
    };
  }
}

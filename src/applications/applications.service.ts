import { NotificationsService } from '../notifications/notifications.service';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApplicationStatusHistoryEntity } from '../database/entities/application-status-history.entity';
import { TrackedApplicationEntity } from '../database/entities/tracked-application.entity';
import { CreateApplicationDto, UpdateApplicationDto } from './applications.dto';

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly alerts: NotificationsService,
    @InjectRepository(TrackedApplicationEntity)
    private readonly applications: Repository<TrackedApplicationEntity>,
  ) {}

  list(userId: string) {
    return this.applications.find({
      order: { updatedAt: 'DESC', history: { changedAt: 'ASC' } },
      relations: { history: true },
      where: { userId },
    });
  }

  async create(userId: string, dto: CreateApplicationDto) {
    const date = new Date(`${dto.applicationDate}T00:00:00.000Z`);
    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== dto.applicationDate
    ) {
      throw new BadRequestException(
        'Application date must be a valid calendar date.',
      );
    }

    const saved = await this.applications.manager.transaction(
      async (manager) => {
        const applicationRepository = manager.getRepository(
          TrackedApplicationEntity,
        );
        const historyRepository = manager.getRepository(
          ApplicationStatusHistoryEntity,
        );
        const application = await applicationRepository.save(
          applicationRepository.create({
            applicationDate: dto.applicationDate,
            company: dto.company.trim(),
            cvVersion: dto.cvVersion.trim(),
            jobTitle: dto.jobTitle.trim(),
            notes: dto.notes.trim(),
            status: dto.status,
            userId,
          }),
        );
        const initialHistory = historyRepository.create({
          applicationId: application.id,
          fromStatus: null,
          toStatus: dto.status,
        });
        await historyRepository.save(initialHistory);
        return { ...application, history: [initialHistory] };
      },
    );
    await this.alerts.createIfEnabled(
      userId,
      'application',
      'Application tracked',
      saved.jobTitle,
    );
    return saved;
  }
  async update(userId: string, id: string, dto: UpdateApplicationDto) {
    return this.applications.manager.transaction(async (manager) => {
      const applicationRepository = manager.getRepository(
        TrackedApplicationEntity,
      );
      const historyRepository = manager.getRepository(
        ApplicationStatusHistoryEntity,
      );
      const application = await applicationRepository.findOne({
        relations: { history: true },
        order: { history: { changedAt: 'ASC' } },
        where: { id, userId },
      });
      if (!application) {
        throw new NotFoundException('Application record not found.');
      }

      const previousStatus = application.status;
      application.notes = dto.notes.trim();
      application.status = dto.nextStatus;
      await applicationRepository.save(application);
      if (previousStatus !== dto.nextStatus) {
        const change = historyRepository.create({
          applicationId: application.id,
          fromStatus: previousStatus,
          toStatus: dto.nextStatus,
        });
        await historyRepository.save(change);
        application.history.push(change);
      }
      return application;
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    const result = await this.applications.delete({ id, userId });
    if (!result.affected) {
      throw new NotFoundException('Application record not found.');
    }
  }
}

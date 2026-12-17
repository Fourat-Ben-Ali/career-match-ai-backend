import {
  ConflictException,
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash } from 'bcryptjs';
import { Repository } from 'typeorm';
import { UserEntity } from '../database/entities/user.entity';
import { UserSettingsEntity } from '../database/entities/user-settings.entity';
import {
  DeleteAccountDto,
  UpdateAccountDto,
  UpdatePasswordDto,
} from './account.dto';

@Injectable()
export class AccountService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    @InjectRepository(UserSettingsEntity)
    private readonly settings: Repository<UserSettingsEntity>,
  ) {}

  async get(userId: string) {
    const user = await this.users.findOneByOrFail({ id: userId });
    const settings = await this.getOrCreateSettings(userId);
    return {
      email: user.email,
      firstName: user.firstName,
      id: user.id,
      lastName: user.lastName,
      settings: {
        defaultTemplateId: settings.defaultTemplateId,
        language: settings.language,
        notifications: settings.notifications,
        privacy: settings.privacy,
      },
    };
  }

  async update(userId: string, dto: UpdateAccountDto) {
    const user = await this.users.findOneByOrFail({ id: userId });
    if (dto.email && dto.email.toLowerCase() !== user.email) {
      const record = await this.users.findOneOrFail({
        where: { id: userId },
        select: { passwordHash: true },
      });
      if (
        !dto.currentPassword ||
        !(await compare(dto.currentPassword, record.passwordHash))
      )
        throw new ForbiddenException('Confirm your password to change email.');
      user.version++;
      const email = dto.email.trim().toLowerCase();
      const existing = await this.users.findOneBy({ email });
      if (existing && existing.id !== userId) {
        throw new ConflictException(
          'An account with this email already exists.',
        );
      }
      user.email = email;
    }
    if (dto.firstName !== undefined) user.firstName = dto.firstName.trim();
    if (dto.lastName !== undefined) user.lastName = dto.lastName.trim();
    await this.users.save(user);

    const settings = await this.getOrCreateSettings(userId);
    if (dto.language !== undefined) settings.language = dto.language;
    if (dto.privateProfile !== undefined)
      settings.privacy = { privateProfile: dto.privateProfile };
    await this.settings.save(settings);
    return this.get(userId);
  }

  async changePassword(userId: string, dto: UpdatePasswordDto) {
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :userId', { userId })
      .getOne();
    if (!user || !(await compare(dto.currentPassword, user.passwordHash))) {
      throw new ForbiddenException('Current password is incorrect.');
    }
    user.version++;
    user.passwordHash = await hash(dto.newPassword, 12);
    await this.users.save(user);
    return { success: true };
  }

  async delete(
    userId: string,
    dto: DeleteAccountDto,
  ): Promise<{ success: true }> {
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :userId', { userId })
      .getOne();
    if (!user || !(await compare(dto.password, user.passwordHash))) {
      throw new ForbiddenException('Password confirmation is incorrect.');
    }
    await this.users.remove(user);
    return { success: true };
  }

  private async getOrCreateSettings(userId: string) {
    let settings = await this.settings.findOneBy({ userId });
    if (!settings) {
      settings = this.settings.create({ userId });
      settings = await this.settings.save(settings);
    }
    return settings;
  }
}

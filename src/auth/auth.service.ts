import {
  ConflictException,
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { compare, hash } from 'bcryptjs';
import { PasswordResetTokenEntity } from '../database/entities/password-reset-token.entity';
import { UserEntity } from '../database/entities/user.entity';
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
} from './auth.dto';
import { MailerService } from './mailer.service';

const publicUser = (user: UserEntity) => ({
  createdAt: user.createdAt,
  email: user.email,
  firstName: user.firstName,
  id: user.id,
  lastName: user.lastName,
});

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    @InjectRepository(PasswordResetTokenEntity)
    private readonly resetTokens: Repository<PasswordResetTokenEntity>,
    private readonly jwtService: JwtService,
    private readonly mailer: MailerService,
  ) {}

  async register(dto: RegisterDto) {
    if (!dto.termsAccepted) {
      throw new BadRequestException('You must accept the terms to register.');
    }
    const email = dto.email.trim().toLowerCase();
    if (await this.users.exists({ where: { email } })) {
      throw new ConflictException('An account with this email already exists.');
    }

    const user = this.users.create({
      email,
      firstName: dto.firstName.trim(),
      lastName: dto.lastName.trim(),
      passwordHash: await hash(dto.password, 12),
      termsAcceptedAt: new Date(),
    });
    await this.users.save(user);
    return this.createSession(user);
  }

  async login(dto: LoginDto) {
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: dto.email.trim().toLowerCase() })
      .getOne();

    if (!user || !(await compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Email or password is incorrect.');
    }
    return this.createSession(user, dto.rememberMe);
  }

  async restore(accessToken?: string) {
    if (!accessToken) throw new UnauthorizedException();
    const payload = await this.jwtService
      .verifyAsync<{ sub: string; version: number }>(accessToken)
      .catch(() => null);
    if (
      !payload?.sub ||
      !Number.isInteger(payload.version) ||
      !(await this.users.existsBy({
        id: payload.sub,
        version: payload.version,
      }))
    )
      throw new UnauthorizedException();
    return { accessToken };
  }
  async me(id: string) {
    const user = await this.users.findOneBy({ id });
    if (!user) {
      throw new UnauthorizedException('This account is no longer available.');
    }
    return publicUser(user);
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ success: true }> {
    const user = await this.users.findOneBy({
      email: dto.email.trim().toLowerCase(),
    });
    if (user) {
      const token = randomBytes(32).toString('base64url');
      const tokenHash = createHash('sha256').update(token).digest('hex');
      await this.resetTokens.update(
        { userId: user.id, usedAt: IsNull() },
        { usedAt: new Date() },
      );
      await this.resetTokens.save(
        this.resetTokens.create({
          expiresAt: new Date(Date.now() + 30 * 60 * 1000),
          tokenHash,
          userId: user.id,
          usedAt: null,
        }),
      );
      await this.mailer
        .sendPasswordReset(user.email, token)
        .catch(() => console.error('Password recovery delivery failed'));
    }
    return { success: true };
  }

  async logout(id: string) {
    await this.users.increment({ id }, 'version', 1);
    return { success: true };
  }
  async resetPassword(dto: ResetPasswordDto): Promise<{ success: true }> {
    const tokenHash = createHash('sha256').update(dto.token).digest('hex');
    const resetToken = await this.resetTokens.findOne({
      relations: { user: true },
      where: {
        expiresAt: MoreThan(new Date()),
        tokenHash,
        usedAt: IsNull(),
      },
    });
    if (!resetToken) {
      throw new UnauthorizedException('The reset link is invalid or expired.');
    }

    const passwordHash = await hash(dto.newPassword, 12);
    await this.users.manager.transaction(async (manager) => {
      const result = await manager.update(
        PasswordResetTokenEntity,
        {
          id: resetToken.id,
          usedAt: IsNull(),
          expiresAt: MoreThan(new Date()),
        },
        { usedAt: new Date() },
      );
      if (!result.affected) throw new UnauthorizedException();
      await manager.update(UserEntity, resetToken.userId, {
        passwordHash,
        version: () => 'version + 1',
      });
    });
    return { success: true };
  }

  private async createSession(user: UserEntity, rememberMe = false) {
    const expiresIn = rememberMe ? '7d' : '12h';
    const accessToken = await this.jwtService.signAsync(
      { email: user.email, sub: user.id, version: user.version },
      { expiresIn },
    );
    return { accessToken, expiresIn, user: publicUser(user) };
  }
}

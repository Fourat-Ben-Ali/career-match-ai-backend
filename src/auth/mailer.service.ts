import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

@Injectable()
export class MailerService {
  constructor(private readonly config: ConfigService) {}

  async sendPasswordReset(email: string, token: string): Promise<void> {
    const host = this.config.get<string>('SMTP_HOST');
    const port = Number(this.config.get('SMTP_PORT'));
    const user = this.config.get<string>('SMTP_USER');
    const pass = this.config.get<string>('SMTP_PASSWORD');
    const from = this.config.get<string>('SMTP_FROM');
    const appUrl = this.config.get<string>('FRONTEND_URL');

    if (!host || !port || !user || !pass || !from || !appUrl) {
      throw new ServiceUnavailableException(
        'Password recovery email is not configured.',
      );
    }

    const transport = nodemailer.createTransport({
      auth: { pass, user },
      host,
      port,
      secure: port === 465,
    });
    const resetUrl = new URL('/reset-password', appUrl);
    resetUrl.searchParams.set('token', token);

    await transport.sendMail({
      from,
      to: email,
      subject: 'Reset your CareerMatch password',
      text: `Use this link to reset your password. It expires in 30 minutes: ${resetUrl.toString()}`,
    });
  }
}

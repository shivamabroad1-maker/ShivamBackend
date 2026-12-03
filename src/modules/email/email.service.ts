import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  async send(to: string, subject: string, html: string): Promise<boolean> {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!apiKey || !from) {
      this.logger.warn('Email delivery skipped because Resend is not configured.');
      return false;
    }
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [to], subject, html }),
      });
      if (!response.ok) {
        this.logger.error(`Email provider rejected a message (HTTP ${response.status}).`);
        return false;
      }
      return true;
    } catch (error) {
      this.logger.error('Email delivery failed.', error instanceof Error ? error.stack : undefined);
      return false;
    }
  }
}

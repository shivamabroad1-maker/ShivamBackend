import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateContactDto } from './contact.dto';

@Injectable()
export class ContactsService implements OnModuleInit {
  constructor(private readonly db: DatabaseService) {}

  async onModuleInit() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS contacts (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      phone VARCHAR(50),
      subject VARCHAR(255),
      message TEXT NOT NULL,
      replied BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      replied_at TIMESTAMPTZ
    )`);
    await this.db.query(`CREATE TABLE IF NOT EXISTS newsletter_subscriptions (
      email VARCHAR(255) PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
  }

  async subscribe(email: string) {
    await this.db.query(
      'INSERT INTO newsletter_subscriptions (email) VALUES ($1) ON CONFLICT (email) DO NOTHING',
      [email.trim().toLowerCase()],
    );
    return { message: 'Subscription saved' };
  }

  async create(dto: CreateContactDto) {
    const result = await this.db.query(
      'INSERT INTO contacts (name, email, phone, subject, message) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [dto.name, dto.email, dto.phone || null, dto.subject || null, dto.message],
    );
    return { message: 'Message sent successfully', id: result.rows[0].id };
  }

  async findAll() {
    const result = await this.db.query('SELECT * FROM contacts ORDER BY created_at DESC, id DESC');
    return result.rows;
  }

  async update(id: number, replied: boolean) {
    const result = await this.db.query(
      `UPDATE contacts SET replied = $2, replied_at = CASE WHEN $2 THEN COALESCE(replied_at, CURRENT_TIMESTAMP) ELSE NULL END WHERE id = $1 RETURNING *`,
      [id, replied],
    );
    if (!result.rows.length) throw new NotFoundException('Contact message not found');
    return result.rows[0];
  }
}

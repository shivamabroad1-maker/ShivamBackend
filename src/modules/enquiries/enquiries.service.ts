import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateEnquiryDto } from './enquiry.dto';

@Injectable()
export class EnquiriesService implements OnModuleInit {
  constructor(private readonly db: DatabaseService) {}

  async onModuleInit() {
    await this.db.query(`CREATE TABLE IF NOT EXISTS enquiries (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      phone VARCHAR(50) NOT NULL,
      preferred_country VARCHAR(100) NOT NULL,
      preferred_college VARCHAR(255),
      status VARCHAR(50) NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'In Progress', 'Replied')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
    await this.db.query('ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS student_id INTEGER REFERENCES students(id)');
  }

  async create(dto: CreateEnquiryDto, studentId: number | null = null) {
    const result = await this.db.query(
      'INSERT INTO enquiries (name, email, phone, preferred_country, preferred_college, student_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
      [dto.name, dto.email, dto.phone, dto.preferredCountry, dto.preferredCollege || null, studentId],
    );
    return { id: result.rows[0].id, message: 'Enquiry submitted successfully' };
  }

  async findAll() {
    const result = await this.db.query('SELECT * FROM enquiries ORDER BY created_at DESC, id DESC');
    return result.rows;
  }

  async findMine(studentId: number) {
    const result = await this.db.query('SELECT * FROM enquiries WHERE student_id = $1 ORDER BY created_at DESC, id DESC', [studentId]);
    return result.rows;
  }

  async update(id: number, status: string) {
    const result = await this.db.query('UPDATE enquiries SET status = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *', [id, status]);
    if (!result.rows.length) throw new NotFoundException('Enquiry not found');
    return result.rows[0];
  }
}

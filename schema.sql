-- =============================================================================
-- SHIVAM ABROAD CONSULTANCY - DATABASE SCHEMA
-- PostgreSQL / Neon DB Migration Script
-- =============================================================================

-- 1. Create Admins Table (if not exists)
CREATE TABLE IF NOT EXISTS admins (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'admin',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Create Students Table
CREATE TABLE IF NOT EXISTS students (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(50) NOT NULL,
    password VARCHAR(255) NOT NULL,
    country VARCHAR(100) DEFAULT 'UK',
    course VARCHAR(255) DEFAULT NULL,
    preferred_college VARCHAR(255) DEFAULT NULL,
    hint_question VARCHAR(255),
    hint_answer_hash VARCHAR(255),
    email_verified BOOLEAN NOT NULL DEFAULT TRUE,
    verification_code_hash VARCHAR(64),
    verification_code_expires_at TIMESTAMPTZ,
    verification_code_sent_at TIMESTAMPTZ,
    verification_code_attempts INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(50) DEFAULT 'Active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE students ADD COLUMN IF NOT EXISTS hint_question VARCHAR(255);
ALTER TABLE students ADD COLUMN IF NOT EXISTS hint_answer_hash VARCHAR(255);
ALTER TABLE students ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE students ADD COLUMN IF NOT EXISTS verification_code_hash VARCHAR(64);
ALTER TABLE students ADD COLUMN IF NOT EXISTS verification_code_expires_at TIMESTAMPTZ;
ALTER TABLE students ADD COLUMN IF NOT EXISTS verification_code_sent_at TIMESTAMPTZ;
ALTER TABLE students ADD COLUMN IF NOT EXISTS verification_code_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE students ADD COLUMN IF NOT EXISTS reset_code_hash VARCHAR(64);
ALTER TABLE students ADD COLUMN IF NOT EXISTS reset_code_expires_at TIMESTAMPTZ;
ALTER TABLE students ADD COLUMN IF NOT EXISTS reset_code_requested_at TIMESTAMPTZ;
ALTER TABLE students ADD COLUMN IF NOT EXISTS reset_code_attempts INTEGER NOT NULL DEFAULT 0;

-- Create index on student email for rapid lookups
CREATE INDEX IF NOT EXISTS idx_students_email ON students (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_students_status ON students (status);
CREATE INDEX IF NOT EXISTS idx_students_country ON students (country);

-- 3. (Optional) Sample Admin User Seed (password: Admin@123)
CREATE TABLE IF NOT EXISTS contacts (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    subject VARCHAR(255),
    message TEXT NOT NULL,
    replied BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    replied_at TIMESTAMPTZ
);

-- bcrypt hash for 'Admin@123'
INSERT INTO admins (name, email, password, role)
VALUES ('Admin', 'admin@shivamabroad.com', '$2b$10$wTqgI4zEwG9G7o9bWJ4kMeU6qK5k8gG7P2I5Q4P5Q4P5Q4P5Q4P5Q', 'admin')
ON CONFLICT (email) DO NOTHING;

CREATE TABLE IF NOT EXISTS enquiries (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    preferred_country VARCHAR(100) NOT NULL,
    preferred_college VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'In Progress', 'Replied')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS student_id INTEGER REFERENCES students(id);


CREATE TABLE IF NOT EXISTS loan_enquiries (
      id SERIAL PRIMARY KEY,
      student_id INTEGER REFERENCES students(id),
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      phone VARCHAR(50) NOT NULL,
      preferred_country VARCHAR(100) NOT NULL,
      preferred_college VARCHAR(255),
      amount BIGINT NOT NULL CHECK (amount > 0),
      course VARCHAR(255),
      provider VARCHAR(255),
      message TEXT,
      status VARCHAR(50) NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'In Progress', 'Replied')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

CREATE TABLE IF NOT EXISTS newsletter_subscriptions (
    email VARCHAR(255) PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

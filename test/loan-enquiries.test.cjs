const assert = require('node:assert/strict');
const { test } = require('node:test');
const { NestFactory } = require('@nestjs/core');
const { FastifyAdapter } = require('@nestjs/platform-fastify');
const { ValidationPipe } = require('@nestjs/common');
const { JwtService } = require('@nestjs/jwt');
const { AppModule } = require('../dist/app.module');
const { DatabaseService } = require('../dist/modules/database/database.service');

test('loan enquiries validate, save full details and restrict admin access', async () => {
  const app = await NestFactory.create(AppModule, new FastifyAdapter(), { logger: false });
  const records = [];
  app.get(DatabaseService).query = async (sql, params) => {
    if (sql.startsWith('CREATE TABLE') || sql.startsWith('ALTER TABLE')) return { rows: [] };
    if (sql.startsWith('INSERT INTO loan_enquiries')) {
      const [student_id, name, email, phone, preferred_country, preferred_college, amount, course, provider, message] = params;
      records.push({ id: records.length + 1, student_id, name, email, phone, preferred_country, preferred_college, amount, course, provider, message, status: 'New', created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
      return { rows: [{ id: records.length }] };
    }
    if (sql.startsWith('SELECT * FROM loan_enquiries')) return { rows: records };
    if (sql.startsWith('UPDATE loan_enquiries')) {
      const item = records.find((row) => row.id === params[0]);
      if (!item) return { rows: [] };
      item.status = params[1]; return { rows: [item] };
    }
    throw new Error('Unexpected SQL');
  };
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  try {
    await app.init(); const server = app.getHttpAdapter().getInstance(); await server.ready();
    const request = (method, url, payload, token) => server.inject({ method, url, payload, headers: token ? { authorization: `Bearer ${token}` } : {} });
    const student = await app.get(JwtService).signAsync({ sub: 7, role: 'student' });
    const admin = await app.get(JwtService).signAsync({ sub: 1, role: 'SUPER_ADMIN' });
    const url = '/api/loan-enquiries';
    const input = { name: ' Student Name ', email: ' STUDENT@example.com ', phone: '+91 98765 43210', preferredCountry: 'Germany', preferredCollege: 'Arden University Berlin', amount: 2500000, course: 'Masters', provider: 'SBI Global Ed-Vantage', message: 'Please discuss collateral options.' };
    assert.equal((await request('POST', url, input)).statusCode, 401);
    for (const invalid of [{ name: ' ' }, { email: 'bad' }, { phone: 'letters' }, { amount: 0 }, { amount: -1 }, { amount: 1.5 }, { amount: '2500000' }, { preferredCountry: 'unknown' }, { student_id: 999 }, { message: 'x'.repeat(5001) }]) {
      assert.equal((await request('POST', url, { ...input, ...invalid }, student)).statusCode, 400);
    }
    assert.equal((await request('POST', url, input, student)).statusCode, 201);
    assert.equal((await request('GET', url)).statusCode, 401);
    assert.equal((await request('GET', url, undefined, student)).statusCode, 403);
    const [saved] = (await request('GET', url, undefined, admin)).json();
    assert.equal(saved.name, 'Student Name'); assert.equal(saved.email, 'student@example.com');
    assert.equal(saved.amount, 2500000); assert.equal(saved.student_id, 7); assert.equal(saved.message, input.message); assert.equal(saved.course, input.course); assert.equal(saved.provider, input.provider);
    assert.equal((await request('PATCH', url + '/1', { status: 'Replied' }, student)).statusCode, 403);
    assert.equal((await request('PATCH', url + '/1', { status: 'Approved' }, admin)).statusCode, 400);
    assert.equal((await request('PATCH', url + '/999', { status: 'Replied' }, admin)).statusCode, 404);
    assert.equal((await request('PATCH', url + '/1', { status: 'In Progress' }, admin)).json().status, 'In Progress');
    assert.equal((await request('GET', url, undefined, admin)).json()[0].status, 'In Progress');
    const minimal = { name: 'Student Name', email: 'student@example.com', phone: '9876543210', preferredCountry: 'UK', amount: 100000 };
    assert.equal((await request('POST', url, minimal, student)).statusCode, 201);
  } finally { await app.close(); }
});

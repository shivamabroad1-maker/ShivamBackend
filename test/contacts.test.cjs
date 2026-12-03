const assert = require('node:assert/strict');
const { test } = require('node:test');
const { NestFactory } = require('@nestjs/core');
const { FastifyAdapter } = require('@nestjs/platform-fastify');
const { ValidationPipe } = require('@nestjs/common');
const { JwtService } = require('@nestjs/jwt');
const { AppModule } = require('../dist/app.module');
const { DatabaseService } = require('../dist/modules/database/database.service');

test('contact API validates input, protects admin data and persists status through its database service', async () => {
  const app = await NestFactory.create(AppModule, new FastifyAdapter(), { logger: false });
  const records = [];
  const subscriptions = new Set();
  const db = app.get(DatabaseService);
  db.query = async (sql, params) => {
    if ((sql.startsWith('CREATE TABLE') || sql.startsWith('ALTER TABLE'))) return { rows: [] };
    if (sql.startsWith('INSERT INTO newsletter_subscriptions')) {
      assert.match(sql, /ON CONFLICT \(email\) DO NOTHING/);
      subscriptions.add(params[0]);
      return { rows: [] };
    }
    if (sql.startsWith('INSERT INTO contacts')) {
      const [name, email, phone, subject, message] = params;
      const record = { id: records.length + 1, name, email, phone, subject, message, replied: false, created_at: new Date().toISOString(), replied_at: null };
      records.push(record);
      return { rows: [{ id: record.id }] };
    }
    if (sql.startsWith('SELECT * FROM contacts')) return { rows: records };
    if (sql.startsWith('UPDATE contacts')) {
      const record = records.find((item) => item.id === params[0]);
      if (!record) return { rows: [] };
      record.replied = params[1];
      record.replied_at = params[1] ? new Date().toISOString() : null;
      return { rows: [record] };
    }
    throw new Error('Unexpected database query');
  };
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  try {
    await app.init();
    const server = app.getHttpAdapter().getInstance();
    await server.ready();
    const request = (method, url, payload, token) => server.inject({ method, url, payload, headers: token ? { authorization: `Bearer ${token}` } : {} });
    assert.equal((await request('POST', '/api/newsletter', { email: 'invalid' })).statusCode, 400);
    assert.equal((await request('POST', '/api/newsletter', { email: ' Reader@example.com ' })).statusCode, 201);
    assert.equal((await request('POST', '/api/newsletter', { email: 'reader@example.com' })).statusCode, 201);
    assert.deepEqual([...subscriptions], ['reader@example.com']);
    const admin = await app.get(JwtService).signAsync({ sub: 1, role: 'admin' });
    const student = await app.get(JwtService).signAsync({ sub: 2, role: 'student' });
    const superAdmin = await app.get(JwtService).signAsync({ sub: 3, role: 'SUPER_ADMIN' });
    const upperAdmin = await app.get(JwtService).signAsync({ sub: 4, role: 'ADMIN' });
    assert.equal((await request('GET', '/api/contacts', undefined, superAdmin)).statusCode, 200);
    assert.equal((await request('GET', '/api/contacts', undefined, upperAdmin)).statusCode, 200);
    assert.equal((await request('GET', '/api/contacts')).statusCode, 401);
    assert.equal((await request('GET', '/api/contacts', undefined, 'bad-token')).statusCode, 401);
    assert.equal((await request('GET', '/api/contacts', undefined, student)).statusCode, 403);
    assert.equal((await request('POST', '/api/contacts', { name: ' ', email: 'invalid', message: ' ' })).statusCode, 400);
    const payload = { name: ' Test Visitor ', email: ' VISITOR@example.com ', phone: '+91 98765 43210', subject: 'Study abroad', message: 'First line\nSecond line' };
    for (const phone of ['defadfda', '12345', '+91++++12345678', '1234567890123456']) {
      assert.equal((await request('POST', '/api/contacts', { ...payload, phone })).statusCode, 400);
    }
    assert.equal((await request('POST', '/api/contacts', { ...payload, replied: true })).statusCode, 400);
    assert.equal((await request('POST', '/api/contacts', payload)).statusCode, 201);
    let messages = (await request('GET', '/api/contacts', undefined, admin)).json();
    assert.equal(messages[0].name, 'Test Visitor');
    assert.equal(messages[0].email, 'visitor@example.com');
    assert.equal(messages[0].message, payload.message);
    assert.equal(messages[0].phone, payload.phone);
    assert.equal(messages[0].subject, payload.subject);
    assert.equal((await request('PATCH', '/api/contacts/1', { replied: true })).statusCode, 401);
    assert.equal((await request('PATCH', '/api/contacts/1', { replied: true }, student)).statusCode, 403);
    assert.equal((await request('PATCH', '/api/contacts/1', { replied: 'true' }, admin)).statusCode, 400);
    assert.equal((await request('PATCH', '/api/contacts/999', { replied: true }, admin)).statusCode, 404);
    assert.equal((await request('PATCH', '/api/contacts/1', { replied: true }, superAdmin)).json().replied, true);
    messages = (await request('GET', '/api/contacts', undefined, admin)).json();
    assert.ok(messages[0].replied_at);
    assert.equal(messages[0].replied, true);
    assert.equal((await request('PATCH', '/api/contacts/1', { replied: false }, admin)).json().replied_at, null);
    assert.equal((await request('POST', '/api/contacts', { name: 'Visitor', email: 'v@example.com', message: 'No optional fields' })).statusCode, 201);
  } finally {
    await app.close();
  }
});

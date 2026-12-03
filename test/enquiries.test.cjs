const assert = require('node:assert/strict');
const { test } = require('node:test');
const { NestFactory } = require('@nestjs/core');
const { FastifyAdapter } = require('@nestjs/platform-fastify');
const { ValidationPipe } = require('@nestjs/common');
const { JwtService } = require('@nestjs/jwt');
const { AppModule } = require('../dist/app.module');
const { DatabaseService } = require('../dist/modules/database/database.service');

test('enquiries validate submissions and protect admin listing and status changes', async () => {
  const app = await NestFactory.create(AppModule, new FastifyAdapter(), { logger: false });
  const records = [];
  app.get(DatabaseService).query = async (sql, params) => {
    if ((sql.startsWith('CREATE TABLE') || sql.startsWith('ALTER TABLE'))) return { rows: [] };
    if (sql.startsWith('INSERT INTO enquiries')) {
      const [name, email, phone, preferred_country, preferred_college, student_id] = params;
      records.push({ id: records.length + 1, name, email, phone, preferred_country, preferred_college, student_id, status: 'New', created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
      return { rows: [{ id: records.length }] };
    }
    if (sql.includes('WHERE student_id = $1')) return { rows: records.filter((r) => r.student_id === params[0]) };
    if (sql.startsWith('SELECT * FROM enquiries')) return { rows: records };
    if (sql.startsWith('UPDATE enquiries')) {
      const item = records.find((r) => r.id === params[0]);
      if (!item) return { rows: [] };
      item.status = params[1]; return { rows: [item] };
    }
    throw new Error('Unexpected SQL');
  };
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  try {
    await app.init();
    const server = app.getHttpAdapter().getInstance(); await server.ready();
    const request = (method, url, payload, token) => server.inject({ method, url, payload, headers: token ? { authorization: `Bearer ${token}` } : {} });
    const admin = await app.get(JwtService).signAsync({ sub: 1, role: 'SUPER_ADMIN' });
    const student = await app.get(JwtService).signAsync({ sub: 2, role: 'student' });
    assert.equal((await request('GET', '/api/students')).statusCode, 401);
    assert.equal((await request('GET', '/api/students', undefined, student)).statusCode, 403);
    assert.equal((await request('GET', '/api/students/1', undefined, student)).statusCode, 403);
    assert.equal((await request('POST', '/api/enquiries', {})).statusCode, 400);
    assert.equal((await request('POST', '/api/enquiries', { name: 'Visitor', email: 'visitor@example.com', phone: '+91 98765 43210', preferredCountry: 'UK' }, 'bad-token')).statusCode, 401);
    const input = { name: ' Visitor ', email: ' VISITOR@example.com ', phone: '+91 98765 43210', preferredCountry: 'UK', preferredCollege: 'Oxford' };
    assert.equal((await request('GET', '/api/enquiries')).statusCode, 401);
    assert.equal((await request('GET', '/api/enquiries', undefined, student)).statusCode, 403);
    for (const invalid of [{ name: ' ' }, { name: '1' }, { name: 'Name123' }, { name: '...' }, { email: 'bad' }, { phone: 'letters' }, { phone: '' }, { preferredCountry: '' }, { preferredCountry: 'unknown' }, { preferredCollege: 'x'.repeat(256) }, { status: 'Replied' }]) {
      assert.equal((await request('POST', '/api/enquiries', { ...input, ...invalid }, student)).statusCode, 400);
    }
    assert.equal((await request('POST', '/api/enquiries', input, student)).statusCode, 201);
    const [saved] = (await request('GET', '/api/enquiries', undefined, admin)).json();
    const otherStudent = await app.get(JwtService).signAsync({ sub: 999, role: 'student' });
    assert.equal((await request('GET', '/api/enquiries/mine')).statusCode, 401);
    assert.equal((await request('GET', '/api/enquiries/mine', undefined, admin)).statusCode, 403);
    assert.equal((await request('GET', '/api/enquiries/mine', undefined, student)).json().length, 1);
    assert.equal((await request('GET', '/api/enquiries/mine', undefined, otherStudent)).json().length, 0);
    assert.equal(saved.name, 'Visitor'); assert.equal(saved.email, 'visitor@example.com');
    assert.equal(saved.phone, input.phone); assert.equal(saved.preferred_country, 'UK'); assert.equal(saved.preferred_college, 'Oxford'); assert.equal(saved.status, 'New'); assert.ok(saved.created_at);
    assert.equal((await request('PATCH', '/api/enquiries/1', { status: 'Replied' })).statusCode, 401);
    assert.equal((await request('PATCH', '/api/enquiries/1', { status: 'Replied' }, student)).statusCode, 403);
    assert.equal((await request('PATCH', '/api/enquiries/1', { status: 'invalid' }, admin)).statusCode, 400);
    assert.equal((await request('PATCH', '/api/enquiries/999', { status: 'Replied' }, admin)).statusCode, 404);
    assert.equal((await request('PATCH', '/api/enquiries/1', { status: 'In Progress' }, admin)).json().status, 'In Progress');
    assert.equal((await request('GET', '/api/enquiries', undefined, admin)).json()[0].status, 'In Progress');
    const { preferredCollege, ...withoutCollege } = input;
    assert.equal((await request('POST', '/api/enquiries', withoutCollege, student)).statusCode, 201);
    assert.equal((await request('POST', '/api/enquiries', input)).statusCode, 201);
    const anonymousEnquiry = records.find((record) => record.student_id === null);
    assert.ok(anonymousEnquiry);
  } finally { await app.close(); }
});

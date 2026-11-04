const assert = require('node:assert/strict');
const { test } = require('node:test');
const { NestFactory } = require('@nestjs/core');
const { FastifyAdapter } = require('@nestjs/platform-fastify');
const { JwtService } = require('@nestjs/jwt');
const { AppModule } = require('../dist/app.module');
const { DatabaseService } = require('../dist/modules/database/database.service');

test('dashboard requires admin and returns real summary shapes including empty datasets', async () => {
  const app = await NestFactory.create(AppModule, new FastifyAdapter(), { logger: false });
  let empty = false;
  app.get(DatabaseService).query = async (sql) => {
    if (sql.startsWith('CREATE TABLE') || sql.startsWith('ALTER TABLE')) return { rows: [] };
    if (sql.includes('AS active_enquiries')) return { rows: [{ students: empty ? 0 : 4, active_enquiries: empty ? 0 : 2, new_enquiries: empty ? 0 : 1, replied_enquiries: empty ? 0 : 1, pending_contacts: empty ? 0 : 1, total_contacts: empty ? 0 : 2 }] };
    if (empty) return { rows: [] };
    if (sql.includes('GROUP BY 1')) return { rows: [{ country: 'UK', count: 3 }, { country: 'Germany', count: 1 }] };
    if (sql.includes('GROUP BY status')) return { rows: [{ status: 'New', count: 1 }, { status: 'In Progress', count: 1 }, { status: 'Replied', count: 1 }] };
    if (sql.includes('UNION ALL')) return { rows: [{ type: 'contact', id: 3, name: 'Visitor', status: 'Pending reply', created_at: new Date().toISOString() }] };
    if (sql.includes('ROW_NUMBER()')) return { rows: [{ id: 1, name: 'Student', preferred_country: 'UK', status: 'New', created_at: new Date().toISOString(), updated_at: new Date().toISOString() }] };
    throw new Error('Unexpected query');
  };
  try {
    await app.init(); const server = app.getHttpAdapter().getInstance(); await server.ready();
    const get = (token) => server.inject({ method: 'GET', url: '/api/dashboard', headers: token ? { authorization: `Bearer ${token}` } : {} });
    const student = await app.get(JwtService).signAsync({ sub: 1, role: 'student' });
    const admin = await app.get(JwtService).signAsync({ sub: 2, role: 'SUPER_ADMIN' });
    assert.equal((await get()).statusCode, 401);
    assert.equal((await get(student)).statusCode, 403);
    const response = await get(admin); assert.equal(response.statusCode, 200);
    const data = response.json(); assert.equal(data.stats.students, 4);
    assert.equal(data.stats.active_enquiries, 2); assert.equal(data.destinations[0].percentage, 75);
    assert.equal(data.pipeline[0].count, 1); assert.equal(data.pipeline[0].enquiries[0].name, 'Student');
    assert.equal(data.pipeline[1].enquiries.length, 0); assert.equal(data.attention[0].type, 'contact'); assert.ok(data.generated_at);
    empty = true;
    const blank = (await get(admin)).json(); assert.equal(blank.stats.students, 0);
    assert.deepEqual(blank.destinations, []); assert.deepEqual(blank.attention, []);
    assert.equal(blank.pipeline.length, 3); assert.ok(blank.pipeline.every((stage) => stage.count === 0 && stage.enquiries.length === 0));
  } finally { await app.close(); }
});

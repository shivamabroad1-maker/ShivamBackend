const assert = require('node:assert/strict');
const { test } = require('node:test');
const bcrypt = require('bcryptjs');
const { StudentsService } = require('../dist/modules/students/students.service');

test('student sign-in normalizes phone numbers and asks for email when a phone is shared', async () => {
  const student = { id: 2, email: 'student@example.com', password: await bcrypt.hash('test-password', 4) };
  let matchingPhones = [student];
  const db = {
    async query(sql, params) {
      if (sql.includes('LOWER(email)')) {
        assert.deepEqual(params, ['student@example.com']);
        return { rows: [student] };
      }
      assert.ok(sql.includes('regexp_replace'));
      assert.match(sql, /LIMIT 2/);
      assert.deepEqual(params, [sql.includes('WHERE RIGHT(') ? '9876543210' : '919876543210']);
      return { rows: matchingPhones };
    },
  };
  const service = new StudentsService(db, { signAsync: async () => 'test-token' });
  assert.equal((await service.login({ identifier: '+91 (98765) 43210', password: 'test-password' })).student.id, 2);
  matchingPhones = [student, { id: 3 }];
  await assert.rejects(
    service.login({ identifier: '9876543210', password: 'test-password' }),
    /sign in with your email address/,
  );
  assert.equal((await service.login({ identifier: ' STUDENT@example.com ', password: 'test-password' })).student.id, 2);
});

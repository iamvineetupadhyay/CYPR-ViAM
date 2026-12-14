const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const express = require('express');

process.env.CYPR_DATA_DIR = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'viam-payment-'));
delete process.env.TURSO_DATABASE_URL;
delete process.env.TURSO_AUTH_TOKEN;
process.env.JWT_SECRET = randomBytes(32).toString('hex');
const db = require('../services/dbService');
const { generateToken } = require('../utils/crypto');

test('only the submitting account can track its payment and approval applies once', async t => {
  const app = express();
  app.use(express.json());
  app.use('/payments', require('../routes/paymentRoutes'));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  const owner = { id: 'owner', email: 'owner@example.test', name: 'Owner', password: 'unused' };
  const other = { id: 'other', email: 'other@example.test', name: 'Other', password: 'unused' };
  db.createUser(owner);
  db.createUser(other);
  const request = (path, user, body) => fetch('http://127.0.0.1:' + server.address().port + '/payments/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(user && { Authorization: 'Bearer ' + generateToken(user) }) },
    body: JSON.stringify(body)
  });
  const payload = { email: other.email, planId: 'weekly_pro', utrNumber: 'abcdef123456' };
  assert.equal((await request('submit', null, payload)).status, 401);
  assert.equal((await request('user')).status, 401);
  assert.equal((await request('submit', owner, { ...payload, planId: 'unknown' })).status, 400);
  const result = await request('submit', owner, payload);
  assert.equal(result.status, 200);
  const { paymentId } = await result.json();
  const status = 'status?id=' + paymentId;
  assert.equal((await (await request(status, owner)).json()).status, 'PENDING');
  assert.equal((await request(status, other)).status, 404);
  assert.deepEqual((await (await request('user?email=' + owner.email, other)).json()).payments, []);
  assert.equal((await request('submit', other, { ...payload, utrNumber: 'ABCDEF123456' })).status, 409);
  assert.equal(db.updatePaymentStatus(paymentId, 'APPROVED'), true);
  assert.equal(db.updatePaymentStatus(paymentId, 'APPROVED'), false);
  assert.equal((await (await request(status, owner)).json()).status, 'APPROVED');
  db.deleteAccount(owner);
  assert.deepEqual(db.getUserPayments(owner.email), []);
});

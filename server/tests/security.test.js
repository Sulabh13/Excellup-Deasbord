const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');

const User = require('../models/User');
const { escapeRegex, sanitizeObject } = require('../utils/security');
const sanitizeInput = require('../middleware/sanitize');
const { protect, authorize } = require('../middleware/auth');

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

describe('Security Utilities & Middleware', () => {
  it('escapeRegex escapes special regex characters safely', () => {
    const malicious = '.*+?^${}()|[]\\admin';
    const escaped = escapeRegex(malicious);
    assert.equal(escaped, '\\.\\*\\+\\?\\^\\$\\{\\}\\(\\)\\|\\[\\]\\\\admin');
    const regex = new RegExp(escaped, 'i');
    assert.equal(regex.test('.*+?^${}()|[]\\admin'), true);
    assert.equal(regex.test('anythingadmin'), false);
  });

  it('sanitizeObject strips $ operators and dotted keys recursively', () => {
    const dirty = {
      email: 'user@excellup.com',
      password: { $ne: null },
      nested: {
        $gt: 0,
        'profile.role': 'admin',
        safe: 'ok',
      },
      arr: [{ $where: '1==1', valid: 42 }],
    };
    const clean = sanitizeObject(dirty);
    assert.deepEqual(clean, {
      email: 'user@excellup.com',
      password: {},
      nested: { safe: 'ok' },
      arr: [{ valid: 42 }],
    });
  });

  it('sanitizeInput middleware cleans req.body, req.query, req.params', () => {
    const req = {
      body: { email: 'a@b.com', $ne: 1 },
      query: { search: 'foo', $where: 'bad' },
      params: { id: '123', 'a.b': 'bad' },
    };
    const res = createMockRes();
    let nextCalled = false;
    sanitizeInput(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
    assert.deepEqual(req.body, { email: 'a@b.com' });
    assert.deepEqual(req.query, { search: 'foo' });
    assert.deepEqual(req.params, { id: '123' });
  });

  it('User.matchPassword enforces exact password case-sensitivity', async () => {
    const hash = await bcrypt.hash('Admin@123', 10);
    const user = new User({ name: 'Admin', email: 'admin@excellup.com', password: hash, role: 'admin' });
    assert.equal(await user.matchPassword('Admin@123'), true);
    assert.equal(await user.matchPassword('admin@123'), false);
    assert.equal(await user.matchPassword('ADMIN@123'), false);
    assert.equal(await user.matchPassword(''), false);
  });

  it('protect rejects requests without token with 401', async () => {
    const req = { headers: {}, cookies: {} };
    const res = createMockRes();
    let nextCalled = false;
    await protect(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.success, false);
  });

  it('authorize enforces RBAC roles with 403', () => {
    const mw = authorize('admin');
    const res = createMockRes();
    let nextCalled = false;
    mw({ user: { role: 'student' } }, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);

    let allowedNext = false;
    mw({ user: { role: 'admin' } }, createMockRes(), () => {
      allowedNext = true;
    });
    assert.equal(allowedNext, true);
  });
});

import test from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.TEST_API_URL || 'http://localhost:4000';

async function req(path, opts = {}, token = null) {
  const res = await fetch(BASE + path, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.headers || {})
    }
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

test('INTERIO360 Security, Isolation, Estimation, Proposal & Payment Suite', async (t) => {
  let adminToken;
  let custAToken;
  let custBToken;
  let custAId;
  let custBProjectId;

  await t.test('1. Health endpoint responds ok', async () => {
    const r = await req('/health');
    assert.equal(r.status, 200);
    assert.equal(r.body.status, 'ok');
  });

  await t.test('2. Portal login separation rejects cross-portal accounts', async () => {
    const badCust = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@example.com', password: 'Password123!', portal: 'customer' })
    });
    assert.equal(badCust.status, 403);

    const badAdmin = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'customer@example.com', password: 'Password123!', portal: 'admin' })
    });
    assert.equal(badAdmin.status, 403);

    const adm = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@example.com', password: 'Password123!', portal: 'admin' })
    });
    assert.equal(adm.status, 200);
    adminToken = adm.body.token;

    const custA = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'customer@example.com', password: 'Password123!', portal: 'customer' })
    });
    assert.equal(custA.status, 200);
    custAToken = custA.body.token;
    custAId = custA.body.user.id;

    const custB = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'rahul.customer@example.com', password: 'Password123!', portal: 'customer' })
    });
    assert.equal(custB.status, 200);
    custBToken = custB.body.token;
  });

  await t.test('3. Customer cannot access Admin endpoints or other customer projects', async () => {
    const custList = await req('/api/customers', {}, custAToken);
    assert.equal(custList.status, 403);

    const leads = await req('/api/leads', {}, custAToken);
    assert.equal(leads.status, 403);

    const audit = await req('/api/audit-logs', {}, custAToken);
    assert.equal(audit.status, 403);

    const bProjs = await req('/api/projects', {}, custBToken);
    assert.equal(bProjs.status, 200);
    custBProjectId = bProjs.body[0].id;

    const crossAccess = await req(`/api/projects/${custBProjectId}`, {}, custAToken);
    assert.equal(crossAccess.status, 404);
  });

  await t.test('4. Customer 360 returns full customer profile, properties, projects & staff list', async () => {
    const c360 = await req(`/api/customers/${custAId}/360`, {}, adminToken);
    assert.equal(c360.status, 200);
    assert.equal(c360.body.customer.email, 'customer@example.com');
    assert.ok(Array.isArray(c360.body.customer.properties));
    assert.ok(Array.isArray(c360.body.customer.projects));
    assert.ok(Array.isArray(c360.body.staff));
  });

  await t.test('5. Property Create -> Update -> Delete lifecycle works for Customer', async () => {
    const created = await req('/api/properties', {
      method: 'POST',
      body: JSON.stringify({ name: 'Test Villa Unit', propertyType: 'Villa', city: 'Bengaluru', builtUpArea: 2200, bedrooms: 3, bathrooms: 3 })
    }, custAToken);
    assert.equal(created.status, 201);
    const propId = created.body.id;

    const updated = await req(`/api/properties/${propId}`, {
      method: 'PUT',
      body: JSON.stringify({ name: 'Test Villa Unit Updated', builtUpArea: 2400 })
    }, custAToken);
    assert.equal(updated.status, 200);
    assert.equal(updated.body.builtUpArea, 2400);

    const deleted = await req(`/api/properties/${propId}`, { method: 'DELETE' }, custAToken);
    assert.equal(deleted.status, 200);
  });

  await t.test('6. Formula BOQ/BOM calculation & Approved Proposal Immutability', async () => {
    const custAProjs = await req('/api/projects', {}, custAToken);
    const projectId = custAProjs.body[0].id;

    const est = await req(`/api/projects/${projectId}/estimate`, {
      method: 'POST',
      body: JSON.stringify({ packageType: 'Standard' })
    }, custAToken);
    assert.equal(est.status, 201);
    assert.ok(est.body.total > 0);
    assert.ok(Array.isArray(est.body.boq) && est.body.boq.length > 0);
    assert.ok(Array.isArray(est.body.bom) && est.body.bom.length > 0);

    const props = await req(`/api/projects/${projectId}/proposals`, {}, adminToken);
    const approvedProp = props.body.find((p) => p.status === 'APPROVED');
    if (approvedProp) {
      const mut = await req(`/api/proposals/${approvedProp.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'REJECTED' })
      }, adminToken);
      assert.equal(mut.status, 409);
    }
  });

  await t.test('7. Invoice payment verification enforces idempotency & duplicate ref protection', async () => {
    const invRes = await req('/api/invoices', {}, custAToken);
    const paidInv = invRes.body.find((i) => i.status === 'PAID');
    assert.ok(paidInv, 'Seeded paid invoice must exist');

    // Replay same transactionRef -> 200 idempotent
    const replay = await req(`/api/invoices/${paidInv.id}/verify-payment`, {
      method: 'POST',
      body: JSON.stringify({ orderId: 'order_replay', transactionRef: paidInv.transactionRef })
    }, custAToken);
    assert.equal(replay.status, 200);

    // Different transactionRef on already-paid invoice -> 409 Conflict
    const conflict = await req(`/api/invoices/${paidInv.id}/verify-payment`, {
      method: 'POST',
      body: JSON.stringify({ orderId: 'order_dup', transactionRef: 'pay_NEW_DIFF_999' })
    }, custAToken);
    assert.equal(conflict.status, 409);
  });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Isolate SQLite test DB before importing server
const testDbPath = path.join(os.tmpdir(), `findora-test-${Date.now()}.db`);
process.env.DATABASE_PATH = testDbPath;
process.env.NODE_ENV = 'test';

const { app } = await import('../src/index.js');
const { runVisionAgent } = await import('../src/agents/visionAgent.js');

let server;
let baseUrl;
const uploadedFilesToCleanup = [];

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  for (const fileUrl of uploadedFilesToCleanup) {
    const filename = path.basename(fileUrl);
    const full = path.resolve(process.cwd(), 'uploads', filename);
    if (fs.existsSync(full)) {
      try {
        fs.unlinkSync(full);
      } catch {
        // ignore Windows lock cleanup
      }
    }
  }
  for (const suffix of ['', '-wal', '-shm']) {
    const p = `${testDbPath}${suffix}`;
    if (fs.existsSync(p)) {
      try {
        fs.unlinkSync(p);
      } catch {
        // ignore Windows lock cleanup
      }
    }
  }
});

async function registerAndGetHeaders(name, email, password = 'StrongPassword123!') {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  const data = await res.json();
  assert.equal(res.status, 201, `Registration failed: ${JSON.stringify(data)}`);
  return {
    user: data.user,
    token: data.token,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${data.token}`,
    },
  };
}

test('Health check, seeded demo campus items, and privacy protection', async () => {
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, 'ok');
  assert.equal(typeof health.aiAvailable, 'boolean');
  assert.equal(typeof health.googleAuthAvailable, 'boolean');

  const reportsRes = await fetch(`${baseUrl}/api/reports`);
  assert.equal(reportsRes.status, 200);
  const { reports } = await reportsRes.json();
  assert.ok(reports.length >= 10, 'Expected seeded demo reports');

  const serialized = JSON.stringify(reports);
  assert.equal(serialized.includes('orange climbing carabiner'), false);
  assert.equal(serialized.includes('4829'), false);
  assert.equal(serialized.includes('maya.lin@campus.edu'), false);
});

test('Authentication: Register, login, profile update, logout, protected routes, and Google OAuth guard', async () => {
  // Unauthenticated mutation blocked with 401
  const unauthRes = await fetch(`${baseUrl}/api/reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Test' }),
  });
  assert.equal(unauthRes.status, 401);

  // Register user
  const { user, token, headers } = await registerAndGetHeaders(
    'Jordan Taylor',
    `jordan-${Date.now()}@campus.edu`,
    'TestPass123!'
  );
  assert.equal(user.name, 'Jordan Taylor');
  assert.ok(token);

  // Duplicate email rejected with 409
  const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Jordan Duplicate',
      email: user.email,
      password: 'TestPass123!',
    }),
  });
  assert.equal(dupRes.status, 409);

  // Wrong password rejected with 401
  const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: user.email, password: 'WrongPassword!' }),
  });
  assert.equal(badLogin.status, 401);

  // Valid login
  const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: user.email, password: 'TestPass123!' }),
  });
  assert.equal(goodLogin.status, 200);

  // Profile read & update
  const meRes = await fetch(`${baseUrl}/api/auth/me`, { headers });
  assert.equal(meRes.status, 200);
  const patchRes = await fetch(`${baseUrl}/api/auth/profile`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ name: 'Jordan T.' }),
  });
  assert.equal(patchRes.status, 200);
  const patched = await patchRes.json();
  assert.equal(patched.user.name, 'Jordan T.');

  // Google auth fails honestly when GOOGLE_CLIENT_ID is absent or token invalid
  const googleRes = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential: 'invalid-token' }),
  });
  assert.equal(googleRes.status, 401);

  // Logout
  const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
  assert.equal(logoutRes.status, 200);
});

test('Gemini Vision Agent: structured JSON parsing and error fallback handling', async () => {
  const tmpPng = path.join(os.tmpdir(), `vision-test-${Date.now()}.png`);
  const pngBytes = Buffer.from(
    '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c49444154789c63606060000000040001f61738550000000049454e44ae426082',
    'hex'
  );
  fs.writeFileSync(tmpPng, pngBytes);

  const originalKey = process.env.GEMINI_API_KEY;
  const originalFetch = globalThis.fetch;

  try {
    // Case 1: Simulated Gemini Vision structured JSON wrapped in code fences
    process.env.GEMINI_API_KEY = 'test-gemini-key-placeholder-12345';
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '```json\n{"category":"Drinkware","itemType":"Insulated Bottle","primaryColor":"Cobalt Blue","secondaryColors":["White"],"brand":"Hydro Flask","shape":"Cylindrical","material":"Stainless steel","distinctiveFeatures":["White star decal"],"suggestedTitle":"Cobalt Hydro Flask Bottle","suggestedDescription":"Cobalt insulated bottle with white star decal.","confidenceNote":"Clear view."}\n```',
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const okTrace = await runVisionAgent({
      filePath: tmpPng,
      mimeType: 'image/png',
      originalName: 'bottle.png',
    });
    assert.equal(okTrace.status, 'completed');
    assert.equal(okTrace.result.aiAvailable, true);
    assert.equal(okTrace.result.analysisSource, 'gemini_vision');
    assert.equal(okTrace.result.extracted.brand, 'Hydro Flask');

    // Case 2: Simulated Gemini API 429 error -> honest fallback
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ error: { message: 'Quota exceeded' } }), { status: 429 });

    const errTrace = await runVisionAgent({
      filePath: tmpPng,
      mimeType: 'image/png',
      originalName: 'bottle.png',
    });
    assert.equal(errTrace.status, 'fallback');
    assert.equal(errTrace.result.aiAvailable, false);
    assert.equal(errTrace.result.analysisSource, 'manual_fallback');
    assert.ok(errTrace.result.extracted.confidenceNote.includes('Quota exceeded'));
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
    if (fs.existsSync(tmpPng)) fs.unlinkSync(tmpPng);
  }
});

test('Image upload validation & authenticated upload endpoint', async () => {
  const { headers } = await registerAndGetHeaders(
    'Upload Tester',
    `uploader-${Date.now()}@campus.edu`
  );
  const pngBytes = Buffer.from(
    '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c49444154789c63606060000000040001f61738550000000049454e44ae426082',
    'hex'
  );
  const form = new FormData();
  form.append('image', new Blob([pngBytes], { type: 'image/png' }), 'cobalt-bottle.png');
  form.append('hints', JSON.stringify({ category: 'Drinkware' }));

  const res = await fetch(`${baseUrl}/api/vision/analyze`, {
    method: 'POST',
    headers: { Authorization: headers.Authorization },
    body: form,
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.imageUrl.startsWith('/uploads/user-'));
  uploadedFilesToCleanup.push(data.imageUrl);
  assert.equal(data.fileMetadata.dimensions.width, 1);

  // Invalid file type rejected
  const badForm = new FormData();
  badForm.append('image', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
  const badRes = await fetch(`${baseUrl}/api/vision/analyze`, {
    method: 'POST',
    headers: { Authorization: headers.Authorization },
    body: badForm,
  });
  assert.equal(badRes.status, 400);
});

test('Full authenticated journey & authorization: Report -> Reverse Discovery -> Verification -> Handover -> Recovered', async () => {
  const ownerAuth = await registerAndGetHeaders(
    'Samira Chen',
    `samira-${Date.now()}@campus.edu`
  );
  const finderAuth = await registerAndGetHeaders(
    'Devon Park',
    `devon-${Date.now()}@campus.edu`
  );
  const strangerAuth = await registerAndGetHeaders(
    'Stranger User',
    `stranger-${Date.now()}@campus.edu`
  );

  // 1. Owner submits Lost Item
  const lostRes = await fetch(`${baseUrl}/api/reports`, {
    method: 'POST',
    headers: ownerAuth.headers,
    body: JSON.stringify({
      type: 'lost',
      title: 'Silver MacBook Air Charger 67W',
      category: 'Audio & Tech',
      description:
        'White 67W USB-C power adapter with braided white cable and green tape wrap near plug.',
      primaryColor: 'White',
      brand: 'Apple',
      material: 'Plastic',
      distinctiveFeatures: ['Green electrical tape near plug', 'Braided USB-C cable'],
      locationName: 'Gates Hall — Room 202',
      locationZone: 'Engineering Quad',
      eventTime: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    }),
  });
  assert.equal(lostRes.status, 201);
  const lostData = await lostRes.json();
  assert.equal(lostData.report.ownerUserId, ownerAuth.user.id);

  // Stranger cannot edit Owner's report (403)
  const forbiddenEdit = await fetch(`${baseUrl}/api/reports/${lostData.report.id}/analysis`, {
    method: 'PATCH',
    headers: strangerAuth.headers,
    body: JSON.stringify({ brand: 'Dell' }),
  });
  assert.equal(forbiddenEdit.status, 403);

  // 2. Finder submits matching Found Item with sealed private clue -> Reverse Discovery
  const foundRes = await fetch(`${baseUrl}/api/reports`, {
    method: 'POST',
    headers: finderAuth.headers,
    body: JSON.stringify({
      type: 'found',
      title: 'Found Apple White 67W USB-C Charger',
      category: 'Audio & Tech',
      description:
        'Found white Apple 67W USB-C charger with braided cable and green tape wrap near prong.',
      primaryColor: 'White',
      brand: 'Apple',
      material: 'Plastic',
      distinctiveFeatures: ['Green tape wrap near plug', 'Braided cable'],
      locationName: 'Gates Hall — Room 202',
      locationZone: 'Engineering Quad',
      eventTime: new Date(Date.now() - 1 * 3600 * 1000).toISOString(),
      privateClues: [
        {
          id: 'clue-test-1',
          prompt: 'What initials are scratched into the side of the brick?',
          answer: 'SC 2026',
          category: 'unique_mark',
        },
      ],
    }),
  });
  assert.equal(foundRes.status, 201);
  const foundData = await foundRes.json();
  const discovered = foundData.discoveredMatches.find(
    (m) => m.lostReportId === lostData.report.id
  );
  assert.ok(discovered, 'Expected Reverse Discovery to pair the newly found charger');
  assert.ok(discovered.score >= 75);

  // Finder cannot impersonate a claimant on their own found item (403)
  const selfClaimRes = await fetch(`${baseUrl}/api/verifications/start`, {
    method: 'POST',
    headers: finderAuth.headers,
    body: JSON.stringify({
      matchId: discovered.id,
      claimantName: 'Devon Park',
      claimantContact: finderAuth.user.email,
    }),
  });
  assert.equal(selfClaimRes.status, 403);

  // 3. Owner starts verification & secret clue is NOT exposed
  const verStartRes = await fetch(`${baseUrl}/api/verifications/start`, {
    method: 'POST',
    headers: ownerAuth.headers,
    body: JSON.stringify({
      matchId: discovered.id,
      claimantName: 'Samira Chen',
      claimantContact: ownerAuth.user.email,
    }),
  });
  assert.equal(verStartRes.status, 201);
  const verStart = await verStartRes.json();
  assert.equal(JSON.stringify(verStart).includes('SC 2026'), false);

  // Stranger cannot submit answers to Samira's verification (403)
  const strangerAnswer = await fetch(
    `${baseUrl}/api/verifications/${verStart.verificationId}/submit`,
    {
      method: 'POST',
      headers: strangerAuth.headers,
      body: JSON.stringify({ answers: [{ id: 'clue-test-1', answer: 'SC 2026' }] }),
    }
  );
  assert.equal(strangerAnswer.status, 403);

  // 4. Owner submits correct answer -> verified
  const verSubRes = await fetch(
    `${baseUrl}/api/verifications/${verStart.verificationId}/submit`,
    {
      method: 'POST',
      headers: ownerAuth.headers,
      body: JSON.stringify({
        answers: [{ id: 'clue-test-1', answer: 'SC 2026' }],
      }),
    }
  );
  assert.equal(verSubRes.status, 200);
  const verSub = await verSubRes.json();
  assert.equal(verSub.status, 'verified');

  // 5. Arrange Handover & Complete Recovery
  const handoverRes = await fetch(`${baseUrl}/api/recovery/${discovered.id}/handover`, {
    method: 'POST',
    headers: finderAuth.headers,
    body: JSON.stringify({
      handoverLocation: 'Gates Hall Front Desk',
      handoverTime: 'Today, 4:00 PM',
      notes: 'Bring student ID.',
    }),
  });
  assert.equal(handoverRes.status, 200);
  const handover = await handoverRes.json();
  assert.ok(handover.event.handoverCode.startsWith('FND-'));

  const recoverRes = await fetch(`${baseUrl}/api/recovery/${discovered.id}/complete`, {
    method: 'POST',
    headers: ownerAuth.headers,
    body: JSON.stringify({ notes: 'Picked up by Samira.' }),
  });
  assert.equal(recoverRes.status, 200);

  // 6. Verify Profile Summary shows Owner's report and verification
  const profRes = await fetch(`${baseUrl}/api/profile/summary`, { headers: ownerAuth.headers });
  assert.equal(profRes.status, 200);
  const prof = await profRes.json();
  assert.ok(prof.reports.some((r) => r.id === lostData.report.id));
  assert.ok(prof.verifications.some((v) => v.id === verStart.verificationId));
});

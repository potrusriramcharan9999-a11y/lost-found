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

test('Health check, seeded demo campus items, and privacy protection', async () => {
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, 'ok');
  assert.equal(typeof health.aiAvailable, 'boolean');

  const reportsRes = await fetch(`${baseUrl}/api/reports`);
  assert.equal(reportsRes.status, 200);
  const { reports } = await reportsRes.json();
  assert.ok(reports.length >= 10, 'Expected seeded demo reports');

  // Verify private clues and full reporter emails are never exposed
  const serialized = JSON.stringify(reports);
  assert.equal(serialized.includes('orange climbing carabiner'), false);
  assert.equal(serialized.includes('4829'), false);
  assert.equal(serialized.includes('maya.lin@campus.edu'), false);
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

test('Image upload validation & Vision Agent fallback honesty', async () => {
  const pngBytes = Buffer.from(
    '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c49444154789c63606060000000040001f61738550000000049454e44ae426082',
    'hex'
  );
  const form = new FormData();
  form.append('image', new Blob([pngBytes], { type: 'image/png' }), 'cobalt-bottle.png');
  form.append('hints', JSON.stringify({ category: 'Drinkware' }));

  const res = await fetch(`${baseUrl}/api/vision/analyze`, { method: 'POST', body: form });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.imageUrl.startsWith('/uploads/user-'));
  uploadedFilesToCleanup.push(data.imageUrl);
  assert.equal(data.fileMetadata.dimensions.width, 1);

  if (!process.env.GEMINI_API_KEY) {
    assert.equal(data.aiAvailable, false);
    assert.equal(data.analysisSource, 'manual_fallback');
  }

  // Verify uploaded image is also persisted inside SQLite uploads_store (survives disk clean)
  const diskPath = path.resolve(process.cwd(), 'uploads', path.basename(data.imageUrl));
  if (fs.existsSync(diskPath)) fs.unlinkSync(diskPath);
  const serveFromDbRes = await fetch(`${baseUrl}${data.imageUrl}`);
  assert.equal(serveFromDbRes.status, 200);
  assert.equal(serveFromDbRes.headers.get('content-type'), 'image/png');

  // Invalid file type rejected
  const badForm = new FormData();
  badForm.append('image', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
  const badRes = await fetch(`${baseUrl}/api/vision/analyze`, { method: 'POST', body: badForm });
  assert.equal(badRes.status, 400);
});

test('End-to-end journey: Report -> Reverse Discovery -> Edit Traits -> Verification -> Handover -> Recovered', async () => {
  // 1. Submit Lost Item
  const lostRes = await fetch(`${baseUrl}/api/reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
      reporterName: 'Samira Chen',
      reporterContact: 'samira@campus.edu',
    }),
  });
  assert.equal(lostRes.status, 201);
  const lostData = await lostRes.json();
  assert.ok(lostData.report.id.startsWith('REP-L-'));

  // Edit traits via PATCH /api/reports/:id/analysis
  const patchRes = await fetch(`${baseUrl}/api/reports/${lostData.report.id}/analysis`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      brand: 'Apple',
      primaryColor: 'White',
      distinctiveFeatures: ['Green electrical tape near plug', 'Braided USB-C cable'],
    }),
  });
  assert.equal(patchRes.status, 200);

  // 2. Submit matching Found Item with private clue -> Reverse Discovery
  const foundRes = await fetch(`${baseUrl}/api/reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
      reporterName: 'TA Desk',
      reporterContact: 'ta@campus.edu',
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
  assert.equal(discovered.discoveredDirection, 'found_to_lost');

  // 3. Start Verification & ensure secret answer is NOT exposed
  const verStartRes = await fetch(`${baseUrl}/api/verifications/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      matchId: discovered.id,
      claimantName: 'Samira Chen',
      claimantContact: 'samira@campus.edu',
    }),
  });
  assert.equal(verStartRes.status, 201);
  const verStart = await verStartRes.json();
  assert.equal(JSON.stringify(verStart).includes('SC 2026'), false);

  // 4. Submit correct answer -> Verification Agent verifies ownership
  const verSubRes = await fetch(`${baseUrl}/api/verifications/${verStart.verificationId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      answers: [{ id: 'clue-test-1', answer: 'SC 2026' }],
    }),
  });
  assert.equal(verSubRes.status, 200);
  const verSub = await verSubRes.json();
  assert.equal(verSub.status, 'verified');

  // 5. Arrange Handover -> generates pickup code
  const handoverRes = await fetch(`${baseUrl}/api/recovery/${discovered.id}/handover`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      handoverLocation: 'Gates Hall Front Desk',
      handoverTime: 'Today, 4:00 PM',
      notes: 'Bring student ID.',
    }),
  });
  assert.equal(handoverRes.status, 200);
  const handover = await handoverRes.json();
  assert.ok(handover.event.handoverCode.startsWith('FND-'));

  // 6. Complete Recovery
  const recoverRes = await fetch(`${baseUrl}/api/recovery/${discovered.id}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes: 'Picked up by Samira.' }),
  });
  assert.equal(recoverRes.status, 200);

  // 7. Verify Match detail reflects recovered status, timeline, notifications, and agent runs
  const detailRes = await fetch(`${baseUrl}/api/matches/${discovered.id}`);
  const detail = await detailRes.json();
  assert.equal(detail.match.status, 'recovered');
  assert.ok(detail.recoveryEvents.length >= 5);
  assert.ok(detail.agentRuns.length >= 5);

  const notifRes = await fetch(`${baseUrl}/api/notifications`);
  const notifData = await notifRes.json();
  const targetNotif = notifData.notifications.find((n) => n.relatedMatchId === discovered.id);
  assert.ok(targetNotif);

  // Mark notification read
  const readRes = await fetch(`${baseUrl}/api/notifications/${targetNotif.id}/read`, {
    method: 'PATCH',
  });
  assert.equal(readRes.status, 200);

  // Verify fresh SQLite connection to testDbPath reads persisted reports & uploads
  const { DatabaseSync } = await import('node:sqlite');
  const freshConn = new DatabaseSync(testDbPath);
  const persistedLost = freshConn
    .prepare('SELECT id, title, status FROM reports WHERE id = ?')
    .get(lostData.report.id);
  freshConn.close();
  assert.equal(persistedLost.id, lostData.report.id);
  assert.equal(persistedLost.status, 'recovered');
});

test('Manual verification review flow & demo reset endpoint', async () => {
  const scanRes = await fetch(`${baseUrl}/api/matches/scan`, { method: 'POST' });
  assert.equal(scanRes.status, 200);

  // Start verification on MAT-202 (Blue Water Bottle) with partial/uncertain answer -> needs_review
  const startRes = await fetch(`${baseUrl}/api/verifications/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      matchId: 'MAT-202',
      claimantName: 'Liam Patel',
      claimantContact: 'liam.p@campus.edu',
    }),
  });
  assert.equal(startRes.status, 201);
  const startData = await startRes.json();

  const submitRes = await fetch(`${baseUrl}/api/verifications/${startData.verificationId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ answers: [{ id: 'clue-wb-1', answer: 'LP' }] }),
  });
  assert.equal(submitRes.status, 200);
  const submitData = await submitRes.json();
  assert.equal(submitData.status, 'needs_review');

  const reviewRes = await fetch(`${baseUrl}/api/verifications/${startData.verificationId}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision: 'verified', reviewerNote: 'Verified initials in person.' }),
  });
  assert.equal(reviewRes.status, 200);
  const reviewData = await reviewRes.json();
  assert.equal(reviewData.status, 'verified');

  const resetRes = await fetch(`${baseUrl}/api/demo/reset`, { method: 'POST' });
  assert.equal(resetRes.status, 200);
  const resetData = await resetRes.json();
  assert.equal(resetData.ok, true);
});

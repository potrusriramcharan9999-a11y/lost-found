import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateMatchPair, runMatchingAgent } from '../src/agents/matchingAgent.js';
import { validateReportPayload, VALID_STAGE_TRANSITIONS } from '../src/utils/validation.js';

test('evaluateMatchPair: high-confidence match with matching color family and adjacent time', () => {
  const now = Date.now();
  const lost = {
    id: 'L-1',
    type: 'lost',
    title: 'Cobalt Insulated Bottle',
    category: 'Drinkware',
    description: 'Cobalt blue stainless bottle with white diamond sticker on side.',
    primary_color: 'Cobalt Blue',
    brand: 'Hydro Flask',
    material: 'Stainless steel',
    distinctive_features: JSON.stringify(['White diamond sticker']),
    location_name: 'Gates Hall 104',
    location_zone: 'Engineering Quad',
    event_time: new Date(now - 3 * 3600 * 1000).toISOString(),
  };
  const found = {
    id: 'F-1',
    type: 'found',
    title: 'Blue Steel Bottle with Diamond Decal',
    category: 'Drinkware',
    description: 'Found blue stainless bottle with white diamond decal in front row.',
    primary_color: 'Blue',
    brand: 'Hydro Flask',
    material: 'Stainless steel',
    distinctive_features: JSON.stringify(['White diamond decal']),
    location_name: 'Gates Hall — Lecture 104',
    location_zone: 'Engineering Quad',
    event_time: new Date(now - 1 * 3600 * 1000).toISOString(),
  };

  const result = evaluateMatchPair(lost, found);
  assert.ok(result.score >= 75, `Expected High confidence >= 75, got ${result.score}`);
  assert.equal(result.confidenceTier, 'High');
  assert.equal(result.breakdown.length, 6);
  assert.ok(result.matchingCharacteristics.length >= 4);
});

test('evaluateMatchPair: applies cross-category penalty and flags chronological conflicts', () => {
  const now = Date.now();
  const lost = {
    id: 'L-2',
    type: 'lost',
    title: 'Black Canvas Backpack',
    category: 'Backpack & Bags',
    description: 'Black backpack lost today.',
    primary_color: 'Black',
    brand: 'Bellroy',
    distinctive_features: '[]',
    location_name: 'Library',
    location_zone: 'Library & Commons',
    event_time: new Date(now - 1 * 3600 * 1000).toISOString(),
  };
  const foundBeforeLost = {
    id: 'F-2',
    type: 'found',
    title: 'White Student ID Card',
    category: 'ID & Badges',
    description: 'White PVC campus card.',
    primary_color: 'White',
    brand: 'Campus Card',
    distinctive_features: '[]',
    location_name: 'Dining Hall',
    location_zone: 'Dining & Cafes',
    event_time: new Date(now - 30 * 3600 * 1000).toISOString(),
  };

  const result = evaluateMatchPair(lost, foundBeforeLost);
  assert.ok(result.score < 38, `Expected low score < 38, got ${result.score}`);
  assert.ok(
    result.conflictingCharacteristics.some((c) => c.includes('before reported lost time')),
    'Expected chronological conflict note'
  );
});

test('runMatchingAgent: excludes recovered reports and ranks descending by score', () => {
  const target = {
    id: 'F-10',
    type: 'found',
    title: 'Navy Hardcover Notebook',
    category: 'Notebooks & Stationery',
    description: 'Navy Moleskine notebook with cobalt elastic strap.',
    primary_color: 'Navy',
    brand: 'Moleskine',
    distinctive_features: JSON.stringify(['Cobalt elastic strap']),
    location_name: 'Architecture Studio',
    location_zone: 'Engineering Quad',
    event_time: new Date().toISOString(),
  };

  const candidates = [
    {
      id: 'L-REC',
      type: 'lost',
      status: 'recovered',
      title: 'Navy Moleskine Notebook',
      category: 'Notebooks & Stationery',
      description: 'Recovered already.',
      distinctive_features: '[]',
      location_name: 'Architecture Studio',
      location_zone: 'Engineering Quad',
      event_time: new Date().toISOString(),
    },
    {
      id: 'L-OPEN',
      type: 'lost',
      status: 'reported',
      title: 'Slate Navy Hardcover Notebook',
      category: 'Notebooks & Stationery',
      description: 'Navy Moleskine notebook with cobalt elastic strap.',
      primary_color: 'Navy',
      brand: 'Moleskine',
      distinctive_features: JSON.stringify(['Cobalt elastic strap']),
      location_name: 'Architecture Studio',
      location_zone: 'Engineering Quad',
      event_time: new Date().toISOString(),
    },
  ];

  const out = runMatchingAgent({ targetReport: target, candidateReports: candidates });
  assert.equal(out.candidates.length, 1);
  assert.equal(out.candidates[0].lostReportId, 'L-OPEN');
});

test('validateReportPayload & VALID_STAGE_TRANSITIONS enforce strict invariants', () => {
  const bad = validateReportPayload({ type: 'invalid', title: 'ab' });
  assert.ok(bad.errors.length >= 4);

  const ok = validateReportPayload({
    type: 'found',
    title: 'Black Leather Wallet',
    category: 'Wallets & Cards',
    description: 'Found near student union bench.',
    locationName: 'Student Union',
    locationZone: 'Student Union',
    reporterName: 'Desk',
    reporterContact: 'desk@campus.edu',
  });
  assert.equal(ok.errors.length, 0);
  assert.deepEqual(VALID_STAGE_TRANSITIONS.recovered, []);
});

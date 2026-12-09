import { db } from './db.js';
import { evaluateMatchPair } from './agents/matchingAgent.js';
import { buildDemoFixtures } from './data/demoFixtures.js';

function insertDemoReports(demoReports) {
  const stmt = db.prepare(`
    INSERT INTO reports (
      id, type, title, category, description, primary_color, secondary_colors,
      brand, shape, material, distinctive_features, location_name, location_zone,
      event_time, reporter_name, reporter_contact, image_url, image_mime,
      image_analysis_json, analysis_source, private_clues, status, is_demo,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const r of demoReports) {
    stmt.run(
      r.id,
      r.type,
      r.title,
      r.category,
      r.description,
      r.primary_color,
      JSON.stringify(r.secondary_colors),
      r.brand,
      r.shape,
      r.material,
      JSON.stringify(r.distinctive_features),
      r.location_name,
      r.location_zone,
      r.event_time,
      r.reporter_name,
      r.reporter_contact,
      r.image_url,
      r.image_mime,
      r.image_analysis_json,
      r.analysis_source,
      r.private_clues,
      r.status,
      r.is_demo,
      r.created_at,
      r.updated_at
    );
  }
}

function insertDemoMatches(demoMatchSpecs) {
  const reportById = Object.fromEntries(
    db.prepare('SELECT * FROM reports').all().map((row) => [row.id, row])
  );
  const stmt = db.prepare(`
    INSERT INTO matches (
      id, lost_report_id, found_report_id, score, confidence_tier, breakdown_json,
      matching_characteristics, conflicting_characteristics, explanation,
      discovered_direction, status, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  for (const spec of demoMatchSpecs) {
    const evalRes = evaluateMatchPair(reportById[spec.lostId], reportById[spec.foundId]);
    stmt.run(
      spec.id,
      spec.lostId,
      spec.foundId,
      evalRes.score,
      evalRes.confidenceTier,
      JSON.stringify(evalRes.breakdown),
      JSON.stringify(evalRes.matchingCharacteristics),
      JSON.stringify(evalRes.conflictingCharacteristics),
      evalRes.explanation,
      spec.direction,
      spec.status,
      spec.createdAt,
      spec.updatedAt
    );
  }
}

function insertDemoActivity({ demoVerifications, demoRecovery, demoNotifs, demoRuns }) {
  const verStmt = db.prepare(`
    INSERT INTO verifications (
      id, match_id, claimant_name, claimant_contact, questions_json,
      claimant_answers_json, evaluation_json, status, reviewer_note, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);
  for (const v of demoVerifications) {
    verStmt.run(
      v.id,
      v.matchId,
      v.claimantName,
      v.claimantContact,
      JSON.stringify(v.questions),
      JSON.stringify(v.answers),
      JSON.stringify(v.evaluation),
      v.status,
      v.reviewerNote,
      v.createdAt,
      v.updatedAt
    );
  }

  const recStmt = db.prepare(`
    INSERT INTO recovery_events (
      id, match_id, report_id, stage, title, notes,
      handover_location, handover_time, handover_code, actor, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);
  for (const row of demoRecovery) recStmt.run(...row);

  const ntfStmt = db.prepare(`
    INSERT INTO notifications (
      id, event_type, title, message, recipient_role,
      related_report_id, related_match_id, related_verification_id, is_read, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);
  for (const n of demoNotifs) ntfStmt.run(...n);

  const runStmt = db.prepare(`
    INSERT INTO agent_runs (
      id, workflow_id, workflow_name, agent_name, task_title, status,
      input_summary, output_summary, details_json, duration_ms,
      related_report_id, related_match_id, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '{}', ?, ?, ?, 1, ?)
  `);
  for (const r of demoRuns) runStmt.run(...r);
}

/**
 * Seeds the SQLite database with clearly labeled campus demonstration items, matches,
 * verifications, recovery events, notifications, and agent runs.
 */
export function seedDemoData(forceReset = false) {
  const existingCount = db.prepare('SELECT COUNT(*) AS cnt FROM reports').get()?.cnt || 0;
  if (existingCount > 0 && !forceReset) {
    return { seeded: false, reason: 'Database already populated' };
  }

  if (forceReset) {
    db.exec(`
      DELETE FROM recovery_events;
      DELETE FROM agent_runs;
      DELETE FROM notifications;
      DELETE FROM verifications;
      DELETE FROM matches;
      DELETE FROM reports;
    `);
  }

  const fixtures = buildDemoFixtures();
  insertDemoReports(fixtures.demoReports);
  insertDemoMatches(fixtures.demoMatchSpecs);
  insertDemoActivity(fixtures);

  return { seeded: true, count: fixtures.demoReports.length };
}

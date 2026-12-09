import { db } from './db.js';
import { hashPassword } from './auth.js';
import { evaluateMatchPair } from './agents/matchingAgent.js';

function hoursAgo(h) {
  return new Date(Date.now() - h * 60 * 60 * 1000).toISOString();
}

export function seedDemoUsers() {
  const now = new Date().toISOString();
  const demoUsers = [
    {
      id: 'USR-DEMO-MAYA',
      name: 'Maya Lin',
      email: 'maya.lin@campus.edu',
      password: 'FindoraDemo123!',
      role: 'user',
    },
    {
      id: 'USR-DEMO-COORD',
      name: 'Campus Recovery Desk',
      email: 'coordinator@campus.edu',
      password: 'Coordinator123!',
      role: 'coordinator',
    },
  ];

  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (
      id, name, email, password_hash, password_salt, google_sub, avatar_url, role, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, NULL, '', ?, ?, ?)
  `);

  for (const u of demoUsers) {
    const { salt, hash } = hashPassword(u.password);
    insertUser.run(u.id, u.name, u.email, hash, salt, u.role, now, now);
  }
}

export function seedDemoData(forceReset = false) {
  seedDemoUsers();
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
    seedDemoUsers();
  }

  const demoReports = [
    // 1. BLACK BACKPACK (Lost + Found pair at 'matched' stage - ideal for live verification demo!)
    {
      id: 'REP-L-101',
      type: 'lost',
      title: 'Matte Black Canvas Commuter Backpack',
      category: 'Backpack & Bags',
      description:
        'Left my matte black Bellroy-style canvas backpack near the second-floor quiet study carrels. Has a cobalt blue star enamel pin on the upper right pocket and a silver zipper pull.',
      primary_color: 'Black',
      secondary_colors: ['Cobalt Blue', 'Silver'],
      brand: 'Bellroy',
      shape: 'Rectangular soft-shell pack',
      material: 'Recycled woven canvas',
      distinctive_features: [
        'Cobalt blue star enamel pin on top pocket',
        'Silver center zipper pull',
        'Side mesh water sleeve',
      ],
      location_name: 'Main Library — 2nd Floor Quiet Study',
      location_zone: 'Library & Commons',
      event_time: hoursAgo(9),
      reporter_name: 'Maya Lin',
      reporter_contact: 'maya.lin@campus.edu',
      image_url: '/uploads/demo-backpack.svg',
      image_mime: 'image/svg+xml',
      image_analysis_json: JSON.stringify({
        aiAvailable: false,
        analysisSource: 'demo_curated',
        extracted: {
          category: 'Backpack & Bags',
          itemType: 'Commuter Backpack',
          primaryColor: 'Black',
          secondaryColors: ['Cobalt Blue', 'Silver'],
          brand: 'Bellroy',
          shape: 'Rectangular',
          material: 'Woven canvas',
          distinctiveFeatures: ['Cobalt star enamel pin', 'Silver zipper pull'],
        },
      }),
      analysis_source: 'demo_curated',
      private_clues: JSON.stringify([]),
      status: 'matched',
      is_demo: 1,
      created_at: hoursAgo(8.5),
      updated_at: hoursAgo(6),
    },
    {
      id: 'REP-F-102',
      type: 'found',
      title: 'Black Woven Backpack with Blue Star Pin',
      category: 'Backpack & Bags',
      description:
        'Found under study table 14 on the 2nd floor of Main Library. Matte black canvas pack featuring a blue star enamel pin and metallic zipper hardware.',
      primary_color: 'Black',
      secondary_colors: ['Blue', 'Silver'],
      brand: 'Bellroy',
      shape: 'Rectangular',
      material: 'Woven canvas',
      distinctive_features: [
        'Blue star enamel pin on front upper flap',
        'Silver center pocket pull',
        'Side elastic pocket',
      ],
      location_name: 'Main Library — 2nd Floor Study Table 14',
      location_zone: 'Library & Commons',
      event_time: hoursAgo(7),
      reporter_name: 'Library Circulation Desk',
      reporter_contact: 'desk@campus.edu',
      image_url: '/uploads/demo-backpack.svg',
      image_mime: 'image/svg+xml',
      image_analysis_json: JSON.stringify({
        aiAvailable: false,
        analysisSource: 'demo_curated',
        extracted: {
          category: 'Backpack & Bags',
          itemType: 'Canvas Backpack',
          primaryColor: 'Black',
          secondaryColors: ['Cobalt Blue'],
          brand: 'Bellroy',
          shape: 'Rectangular',
          material: 'Canvas',
          distinctiveFeatures: ['Blue star pin', 'Metallic front zipper'],
        },
      }),
      analysis_source: 'demo_curated',
      private_clues: JSON.stringify([
        {
          id: 'clue-bp-1',
          prompt: 'What keychain or tag is clipped inside the front zippered organizer?',
          answer: 'orange climbing carabiner with brass dorm key',
          category: 'attached_accessory',
        },
        {
          id: 'clue-bp-2',
          prompt: 'Which textbook or folder is inside the padded laptop sleeve?',
          answer: 'linear algebra spiral folder',
          category: 'specific_contents',
        },
      ]),
      status: 'matched',
      is_demo: 1,
      created_at: hoursAgo(6.5),
      updated_at: hoursAgo(6),
    },

    // 2. BLUE WATER BOTTLE (Lost + Found pair at 'matched' stage)
    {
      id: 'REP-L-103',
      type: 'lost',
      title: 'Cobalt Blue Insulated Steel Water Bottle',
      category: 'Drinkware',
      description:
        '32oz cobalt blue Hydro Flask left after systems lecture in Gates Hall Room 104. Has a white tilted diamond campus sticker and a small scuff near the bottom right base.',
      primary_color: 'Cobalt Blue',
      secondary_colors: ['Black', 'White'],
      brand: 'Hydro Flask',
      shape: 'Cylindrical bottle with loop cap',
      material: 'Powder-coated stainless steel',
      distinctive_features: [
        'White tilted diamond sticker',
        'Diagonal scuff near bottom rim',
        'Black flex loop cap',
      ],
      location_name: 'Gates Engineering Hall — Room 104',
      location_zone: 'Engineering Quad',
      event_time: hoursAgo(14),
      reporter_name: 'Liam Patel',
      reporter_contact: 'liam.p@campus.edu',
      image_url: '/uploads/demo-bottle.svg',
      image_mime: 'image/svg+xml',
      image_analysis_json: JSON.stringify({
        aiAvailable: false,
        analysisSource: 'demo_curated',
        extracted: {
          category: 'Drinkware',
          itemType: 'Insulated Water Bottle',
          primaryColor: 'Cobalt Blue',
          secondaryColors: ['Black', 'White'],
          brand: 'Hydro Flask',
          shape: 'Cylindrical',
          material: 'Stainless steel',
          distinctiveFeatures: ['Tilted white diamond sticker', 'Base scuff mark'],
        },
      }),
      analysis_source: 'demo_curated',
      private_clues: JSON.stringify([]),
      status: 'matched',
      is_demo: 1,
      created_at: hoursAgo(13.5),
      updated_at: hoursAgo(11),
    },
    {
      id: 'REP-F-104',
      type: 'found',
      title: 'Blue Hydro Flask Bottle with Diamond Sticker',
      category: 'Drinkware',
      description:
        'Picked up from front row seat in Gates Hall 104 after afternoon seminar. Cobalt blue insulated bottle with a tilted white diamond decal and minor scratch along lower side.',
      primary_color: 'Blue',
      secondary_colors: ['White', 'Black'],
      brand: 'Hydro Flask',
      shape: 'Cylindrical',
      material: 'Stainless steel',
      distinctive_features: [
        'White square/diamond decal',
        'Scuff on lower right base',
        'Black strap cap',
      ],
      location_name: 'Gates Engineering Hall — Lecture 104',
      location_zone: 'Engineering Quad',
      event_time: hoursAgo(12),
      reporter_name: 'Prof. Elena Vance',
      reporter_contact: 'evance@campus.edu',
      image_url: '/uploads/demo-bottle.svg',
      image_mime: 'image/svg+xml',
      image_analysis_json: JSON.stringify({
        aiAvailable: false,
        analysisSource: 'demo_curated',
        extracted: {
          category: 'Drinkware',
          itemType: 'Insulated Water Bottle',
          primaryColor: 'Blue',
          secondaryColors: ['White', 'Black'],
          brand: 'Hydro Flask',
          shape: 'Cylindrical',
          material: 'Stainless steel',
          distinctiveFeatures: ['Tilted white decal', 'Lower rim scratch'],
        },
      }),
      analysis_source: 'demo_curated',
      private_clues: JSON.stringify([
        {
          id: 'clue-wb-1',
          prompt: 'What initials or text are written in silver marker underneath the bottle base?',
          answer: 'LP 2027',
          category: 'unique_mark',
        },
      ]),
      status: 'matched',
      is_demo: 1,
      created_at: hoursAgo(11.5),
      updated_at: hoursAgo(11),
    },

    // 3. WIRELESS EARBUDS (At 'handover_arranged' stage so full workflow is inspectable!)
    {
      id: 'REP-L-105',
      type: 'lost',
      title: 'AirPods Pro in Cobalt Silicone Case',
      category: 'Audio & Tech',
      description:
        'Dropped my wireless earbuds charging case near the Student Union espresso counter. White case inside a cobalt blue silicone sleeve with a silver keyring loop.',
      primary_color: 'White',
      secondary_colors: ['Cobalt Blue', 'Silver'],
      brand: 'Apple',
      shape: 'Rounded compact charging case',
      material: 'Polycarbonate & silicone sleeve',
      distinctive_features: [
        'Cobalt blue silicone protective bumper',
        'Silver keyring loop on right side',
        'Green front status LED',
      ],
      location_name: 'Student Union — Ground Espresso Bar',
      location_zone: 'Student Union',
      event_time: hoursAgo(22),
      reporter_name: 'Noah Kim',
      reporter_contact: 'nkim@campus.edu',
      image_url: '/uploads/demo-earbuds.svg',
      image_mime: 'image/svg+xml',
      image_analysis_json: JSON.stringify({
        aiAvailable: false,
        analysisSource: 'demo_curated',
        extracted: {
          category: 'Audio & Tech',
          itemType: 'Wireless Earbuds Case',
          primaryColor: 'White',
          secondaryColors: ['Cobalt Blue'],
          brand: 'Apple',
          shape: 'Rounded rectangle',
          material: 'Plastic with silicone case',
          distinctiveFeatures: ['Cobalt silicone bumper', 'Side keyring'],
        },
      }),
      analysis_source: 'demo_curated',
      private_clues: JSON.stringify([]),
      status: 'handover_arranged',
      is_demo: 1,
      created_at: hoursAgo(21),
      updated_at: hoursAgo(3),
    },
    {
      id: 'REP-F-106',
      type: 'found',
      title: 'Wireless Earbuds Case with Blue Sleeve',
      category: 'Audio & Tech',
      description:
        'Turned in to Union Information Desk from café seating area. White wireless earbuds charging case wrapped in a blue silicone cover with a metal ring.',
      primary_color: 'White',
      secondary_colors: ['Blue', 'Silver'],
      brand: 'Apple',
      shape: 'Compact oval case',
      material: 'Glossy plastic & silicone',
      distinctive_features: [
        'Blue silicone border cover',
        'Metal ring attachment',
      ],
      location_name: 'Student Union — Café Seating',
      location_zone: 'Student Union',
      event_time: hoursAgo(20),
      reporter_name: 'Union Info Desk',
      reporter_contact: 'union.desk@campus.edu',
      image_url: '/uploads/demo-earbuds.svg',
      image_mime: 'image/svg+xml',
      image_analysis_json: JSON.stringify({
        aiAvailable: false,
        analysisSource: 'demo_curated',
        extracted: {
          category: 'Audio & Tech',
          itemType: 'Wireless Earbuds Case',
          primaryColor: 'White',
          secondaryColors: ['Blue'],
          brand: 'Apple',
          shape: 'Rounded',
          material: 'Silicone-wrapped plastic',
          distinctiveFeatures: ['Blue silicone sleeve', 'Silver keyring'],
        },
      }),
      analysis_source: 'demo_curated',
      private_clues: JSON.stringify([
        {
          id: 'clue-eb-1',
          prompt: 'What custom engraving or Bluetooth device name appears on the inside lid?',
          answer: 'NOAH STUDIO',
          category: 'unique_mark',
        },
      ]),
      status: 'handover_arranged',
      is_demo: 1,
      created_at: hoursAgo(19.5),
      updated_at: hoursAgo(3),
    },

    // 4. WALLET (Found wallet + Non-matching/weak lost wallet to demonstrate conflicting characteristics!)
    {
      id: 'REP-F-107',
      type: 'found',
      title: 'Cognac Brown Leather Bifold Wallet',
      category: 'Wallets & Cards',
      description:
        'Found on bench outside Science Center Courtyard. Hand-stitched cognac brown bifold leather wallet with brass snap tab and blue transit card peeking from top slot.',
      primary_color: 'Brown',
      secondary_colors: ['Tan', 'Gold'],
      brand: 'Fossil',
      shape: 'Bifold rectangle',
      material: 'Full-grain leather',
      distinctive_features: [
        'Contrasting tan saddle stitching',
        'Brass snap tab on side',
        'Blue transit pass in top slot',
      ],
      location_name: 'Science Center — South Courtyard Bench',
      location_zone: 'Science Center',
      event_time: hoursAgo(18),
      reporter_name: 'Campus Safety Officer Reed',
      reporter_contact: 'safety@campus.edu',
      image_url: '/uploads/demo-wallet.svg',
      image_mime: 'image/svg+xml',
      image_analysis_json: JSON.stringify({
        aiAvailable: false,
        analysisSource: 'demo_curated',
        extracted: {
          category: 'Wallets & Cards',
          itemType: 'Leather Bifold Wallet',
          primaryColor: 'Brown',
          secondaryColors: ['Gold', 'Blue'],
          brand: 'Fossil',
          shape: 'Bifold',
          material: 'Leather',
          distinctiveFeatures: ['Brass snap closure', 'Contrast perimeter stitching'],
        },
      }),
      analysis_source: 'demo_curated',
      private_clues: JSON.stringify([
        {
          id: 'clue-wl-1',
          prompt: 'Which two items or photos are tucked inside the hidden inner pocket?',
          answer: 'library photocopy receipt and Polaroid of golden retriever',
          category: 'specific_contents',
        },
      ]),
      status: 'reported',
      is_demo: 1,
      created_at: hoursAgo(17.5),
      updated_at: hoursAgo(17.5),
    },
    {
      id: 'REP-L-108',
      type: 'lost',
      title: 'Black Nylon Slim Cardholder Wallet',
      category: 'Wallets & Cards',
      description:
        'Misplaced slim black Ridge-style nylon cardholder wallet near Athletics Center locker room. No cash pocket, elastic strap only.',
      primary_color: 'Black',
      secondary_colors: ['Gray'],
      brand: 'Bellroy',
      shape: 'Slim vertical card sleeve',
      material: 'Ripstop nylon',
      distinctive_features: [
        'Elastic pull-tab strap',
        'Matte black aluminum clip',
      ],
      location_name: 'Recreation Center — Locker Hallway',
      location_zone: 'Athletics & Rec',
      event_time: hoursAgo(16),
      reporter_name: 'Jordan Brooks',
      reporter_contact: 'jbrooks@campus.edu',
      image_url: '/uploads/demo-wallet.svg',
      image_mime: 'image/svg+xml',
      image_analysis_json: JSON.stringify({
        aiAvailable: false,
        analysisSource: 'demo_curated',
        extracted: {
          category: 'Wallets & Cards',
          itemType: 'Slim Cardholder',
          primaryColor: 'Black',
          brand: 'Bellroy',
          material: 'Nylon',
        },
      }),
      analysis_source: 'demo_curated',
      private_clues: JSON.stringify([]),
      status: 'reported',
      is_demo: 1,
      created_at: hoursAgo(15.5),
      updated_at: hoursAgo(15.5),
    },

    // 5. NOTEBOOK (Unresolved Lost Report - ready for a judge to submit a matching Found Notebook!)
    {
      id: 'REP-L-109',
      type: 'lost',
      title: 'Slate Navy Hardcover Field Notebook',
      category: 'Notebooks & Stationery',
      description:
        'Hardcover Moleskine-style slate navy notebook with a cobalt elastic closure band, ivory title label on front cover, and blue ribbon bookmark. Contains architecture studio sketches.',
      primary_color: 'Navy',
      secondary_colors: ['Cobalt Blue', 'Ivory'],
      brand: 'Moleskine',
      shape: 'A5 Hardcover portrait',
      material: 'Coated linen hardcover',
      distinctive_features: [
        'Cobalt blue elastic closure strap',
        'Ivory rectangular title label on cover',
        'Blue fabric bookmark ribbon',
      ],
      location_name: 'Architecture Studio — North Annex',
      location_zone: 'Engineering Quad',
      event_time: hoursAgo(5),
      reporter_name: 'Sofia Alvarez',
      reporter_contact: 'salvarez@campus.edu',
      image_url: '/uploads/demo-notebook.svg',
      image_mime: 'image/svg+xml',
      image_analysis_json: JSON.stringify({
        aiAvailable: false,
        analysisSource: 'demo_curated',
        extracted: {
          category: 'Notebooks & Stationery',
          itemType: 'Hardcover Notebook',
          primaryColor: 'Navy',
          secondaryColors: ['Cobalt Blue', 'Ivory'],
          brand: 'Moleskine',
          shape: 'A5 Rectangular',
          material: 'Hardcover paperboard',
          distinctiveFeatures: ['Cobalt elastic strap', 'Ivory cover label', 'Blue bookmark'],
        },
      }),
      analysis_source: 'demo_curated',
      private_clues: JSON.stringify([]),
      status: 'reported',
      is_demo: 1,
      created_at: hoursAgo(4.5),
      updated_at: hoursAgo(4.5),
    },

    // 6. STUDENT ID CARD (Completed 'recovered' case!)
    {
      id: 'REP-L-110',
      type: 'lost',
      title: 'University Campus Student ID Card',
      category: 'ID & Badges',
      description:
        'Dropped campus ID card with blue top header stripe and dining RFID chip near Dining Pavilion checkout.',
      primary_color: 'White',
      secondary_colors: ['Cobalt Blue'],
      brand: 'Campus Card',
      shape: 'CR80 standard ID card',
      material: 'PVC plastic',
      distinctive_features: ['Blue university header banner', 'Gold RFID chip corner'],
      location_name: 'North Dining Pavilion — West Entrance',
      location_zone: 'Dining & Cafes',
      event_time: hoursAgo(48),
      reporter_name: 'Ethan Brooks',
      reporter_contact: 'ebrooks@campus.edu',
      image_url: '/uploads/demo-idcard.svg',
      image_mime: 'image/svg+xml',
      image_analysis_json: JSON.stringify({
        aiAvailable: false,
        analysisSource: 'demo_curated',
        extracted: {
          category: 'ID & Badges',
          itemType: 'Student ID Card',
          primaryColor: 'White',
          secondaryColors: ['Cobalt Blue'],
          brand: 'Campus Card',
          shape: 'Standard card',
          material: 'PVC',
        },
      }),
      analysis_source: 'demo_curated',
      private_clues: JSON.stringify([]),
      status: 'recovered',
      is_demo: 1,
      created_at: hoursAgo(47),
      updated_at: hoursAgo(26),
    },
    {
      id: 'REP-F-111',
      type: 'found',
      title: 'Found University Student ID Card',
      category: 'ID & Badges',
      description:
        'Found student ID card by West Entrance turnstile at North Dining Pavilion. Blue top bar, standard photo ID.',
      primary_color: 'White',
      secondary_colors: ['Blue'],
      brand: 'Campus Card',
      shape: 'CR80 card',
      material: 'PVC plastic',
      distinctive_features: ['Blue university header banner', 'RFID badge'],
      location_name: 'North Dining Pavilion — Turnstile',
      location_zone: 'Dining & Cafes',
      event_time: hoursAgo(46),
      reporter_name: 'Dining Cashier Desk',
      reporter_contact: 'dining@campus.edu',
      image_url: '/uploads/demo-idcard.svg',
      image_mime: 'image/svg+xml',
      image_analysis_json: JSON.stringify({
        aiAvailable: false,
        analysisSource: 'demo_curated',
        extracted: {
          category: 'ID & Badges',
          itemType: 'Student ID Card',
          primaryColor: 'White',
          secondaryColors: ['Blue'],
          brand: 'Campus Card',
        },
      }),
      analysis_source: 'demo_curated',
      private_clues: JSON.stringify([
        {
          id: 'clue-id-1',
          prompt: 'What are the last 4 digits of the student ID number printed on the card?',
          answer: '4829',
          category: 'unique_mark',
        },
      ]),
      status: 'recovered',
      is_demo: 1,
      created_at: hoursAgo(45.5),
      updated_at: hoursAgo(26),
    },
  ];

  const insertReport = db.prepare(`
    INSERT INTO reports (
      id, user_id, type, title, category, description, primary_color, secondary_colors,
      brand, shape, material, distinctive_features, location_name, location_zone,
      event_time, reporter_name, reporter_contact, image_url, image_mime,
      image_analysis_json, analysis_source, private_clues, status, is_demo,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const r of demoReports) {
    const ownerId =
      r.reporter_contact === 'maya.lin@campus.edu'
        ? 'USR-DEMO-MAYA'
        : r.type === 'found'
          ? 'USR-DEMO-COORD'
          : '';
    insertReport.run(
      r.id,
      ownerId,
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

  // Compute genuine weighted match evaluations for demo pairs
  const reportById = Object.fromEntries(
    db.prepare('SELECT * FROM reports').all().map((row) => [row.id, row])
  );

  const demoMatchSpecs = [
    {
      id: 'MAT-201',
      lostId: 'REP-L-101',
      foundId: 'REP-F-102',
      direction: 'found_to_lost',
      status: 'active',
      createdAt: hoursAgo(6.4),
    },
    {
      id: 'MAT-202',
      lostId: 'REP-L-103',
      foundId: 'REP-F-104',
      direction: 'found_to_lost',
      status: 'active',
      createdAt: hoursAgo(11.4),
    },
    {
      id: 'MAT-203',
      lostId: 'REP-L-105',
      foundId: 'REP-F-106',
      direction: 'found_to_lost',
      status: 'handover_arranged',
      createdAt: hoursAgo(19.4),
    },
    {
      id: 'MAT-204',
      lostId: 'REP-L-108',
      foundId: 'REP-F-107',
      direction: 'lost_to_found',
      status: 'active',
      createdAt: hoursAgo(15.4),
    },
    {
      id: 'MAT-205',
      lostId: 'REP-L-110',
      foundId: 'REP-F-111',
      direction: 'found_to_lost',
      status: 'recovered',
      createdAt: hoursAgo(45.4),
    },
  ];

  const insertMatch = db.prepare(`
    INSERT INTO matches (
      id, lost_report_id, found_report_id, score, confidence_tier, breakdown_json,
      matching_characteristics, conflicting_characteristics, explanation,
      discovered_direction, status, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  for (const spec of demoMatchSpecs) {
    const evalRes = evaluateMatchPair(reportById[spec.lostId], reportById[spec.foundId]);
    insertMatch.run(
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
      hoursAgo(3)
    );
  }

  // Demo Verifications (for handover & recovered cases)
  db.prepare(`
    INSERT INTO verifications (
      id, match_id, claimant_name, claimant_contact, questions_json,
      claimant_answers_json, evaluation_json, status, reviewer_note, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(
    'VER-301',
    'MAT-203',
    'Noah Kim',
    'nkim@campus.edu',
    JSON.stringify([
      {
        id: 'clue-eb-1',
        question: 'What custom engraving or Bluetooth device name appears on the inside lid?',
        clueType: 'unique_mark',
        hasSecretEvidence: true,
      },
    ]),
    JSON.stringify([{ id: 'clue-eb-1', answer: 'NOAH STUDIO' }]),
    JSON.stringify({
      score: 100,
      verdict: 'verified',
      evaluationSource: 'deterministic_comparator',
      summary: 'Claimant demonstrated 100% alignment on confidential interior engraving check.',
      perQuestionResults: [
        {
          id: 'clue-eb-1',
          matchLevel: 'exact',
          note: 'Claimant response precisely aligns with the private identifying record.',
        },
      ],
    }),
    'verified',
    'Confirmed at Student Union Info Desk.',
    hoursAgo(12),
    hoursAgo(8)
  );

  db.prepare(`
    INSERT INTO verifications (
      id, match_id, claimant_name, claimant_contact, questions_json,
      claimant_answers_json, evaluation_json, status, reviewer_note, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(
    'VER-302',
    'MAT-205',
    'Ethan Brooks',
    'ebrooks@campus.edu',
    JSON.stringify([
      {
        id: 'clue-id-1',
        question: 'What are the last 4 digits of the student ID number printed on the card?',
        clueType: 'unique_mark',
        hasSecretEvidence: true,
      },
    ]),
    JSON.stringify([{ id: 'clue-id-1', answer: '4829' }]),
    JSON.stringify({
      score: 100,
      verdict: 'verified',
      evaluationSource: 'deterministic_comparator',
      summary: 'Exact 4-digit ID match confirmed without exposing full card number.',
      perQuestionResults: [
        {
          id: 'clue-id-1',
          matchLevel: 'exact',
          note: 'Claimant response precisely aligns with the private identifying record.',
        },
      ],
    }),
    'verified',
    'Photo ID matched claimant in person.',
    hoursAgo(34),
    hoursAgo(26)
  );

  // Demo Recovery Events
  const demoRecovery = [
    ['REC-601', 'MAT-201', 'REP-L-101', 'reported', 'Lost report registered', 'Matte Black Canvas Commuter Backpack logged at Main Library.', '', '', '', 'Maya Lin', hoursAgo(8.5)],
    ['REC-602', 'MAT-201', 'REP-L-101', 'matched', 'Potential match discovered via Reverse Discovery', 'Found report REP-F-102 paired with lost report REP-L-101. Awaiting ownership verification.', '', '', '', 'Matching Agent', hoursAgo(6.4)],
    ['REC-603', 'MAT-202', 'REP-L-103', 'reported', 'Lost report registered', 'Cobalt Blue Insulated Steel Water Bottle logged at Gates Hall 104.', '', '', '', 'Liam Patel', hoursAgo(13.5)],
    ['REC-604', 'MAT-202', 'REP-L-103', 'matched', 'Potential match discovered', 'Found bottle REP-F-104 matched REP-L-103 in Engineering Quad.', '', '', '', 'Matching Agent', hoursAgo(11.4)],
    ['REC-605', 'MAT-203', 'REP-L-105', 'reported', 'Lost report registered', 'AirPods Pro in Cobalt Silicone Case reported lost at Student Union.', '', '', '', 'Noah Kim', hoursAgo(21)],
    ['REC-606', 'MAT-203', 'REP-L-105', 'matched', 'Potential match discovered', 'Union Info Desk report REP-F-106 matched lost earbuds.', '', '', '', 'Matching Agent', hoursAgo(19.4)],
    ['REC-607', 'MAT-203', 'REP-L-105', 'verification_pending', 'Ownership verification initiated', 'Verification questions issued to Noah Kim.', '', '', '', 'Verification Agent', hoursAgo(12)],
    ['REC-608', 'MAT-203', 'REP-L-105', 'verified', 'Ownership verified', 'Confidential interior engraving check passed (100% alignment).', '', '', '', 'Verification Agent', hoursAgo(8)],
    ['REC-609', 'MAT-203', 'REP-L-105', 'handover_arranged', 'Handover arranged', 'Scheduled campus pickup at Student Union Welcome Desk.', 'Student Union Welcome Desk (Level 1)', 'Today, 4:30 PM', 'FND-749A', 'Recovery Coordinator', hoursAgo(3)],
    ['REC-610', 'MAT-205', 'REP-L-110', 'reported', 'Lost report registered', 'Student ID Card reported lost at North Dining Pavilion.', '', '', '', 'Ethan Brooks', hoursAgo(47)],
    ['REC-611', 'MAT-205', 'REP-L-110', 'matched', 'Potential match discovered', 'Dining Cashier Desk turnstile find paired with Ethan Brooks report.', '', '', '', 'Matching Agent', hoursAgo(45.4)],
    ['REC-612', 'MAT-205', 'REP-L-110', 'verified', 'Ownership verified', 'Last 4 digits verified cleanly.', '', '', '', 'Verification Agent', hoursAgo(34)],
    ['REC-613', 'MAT-205', 'REP-L-110', 'handover_arranged', 'Handover arranged', 'Pickup arranged at North Dining Cashier Desk.', 'North Dining Cashier Desk', 'Yesterday, 2:00 PM', 'FND-318C', 'Recovery Coordinator', hoursAgo(28)],
    ['REC-614', 'MAT-205', 'REP-L-110', 'recovered', 'Item successfully recovered', 'Ethan Brooks picked up his Student ID Card and confirmed receipt.', '', '', 'FND-318C', 'Recovery Coordinator', hoursAgo(26)],
  ];

  const insertRec = db.prepare(`
    INSERT INTO recovery_events (
      id, match_id, report_id, stage, title, notes,
      handover_location, handover_time, handover_code, actor, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);
  for (const row of demoRecovery) {
    insertRec.run(...row);
  }

  // Demo Notifications
  const demoNotifs = [
    ['NTF-401', 'match_discovered', 'Potential match discovered for Black Backpack', 'A found backpack at Main Library Study Table 14 strongly matches Maya Lin\'s lost report. Verification required.', 'owner', 'REP-L-101', 'MAT-201', '', 0, hoursAgo(6.4)],
    ['NTF-402', 'match_discovered', 'Potential match discovered for Cobalt Water Bottle', 'Found bottle in Gates Hall 104 matches Liam Patel\'s report. Initiate ownership verification to claim.', 'owner', 'REP-L-103', 'MAT-202', '', 0, hoursAgo(11.4)],
    ['NTF-403', 'handover_arranged', 'Handover arranged for Wireless Earbuds', 'Pickup scheduled at Student Union Welcome Desk (Today, 4:30 PM). Code: FND-749A.', 'all', 'REP-L-105', 'MAT-203', 'VER-301', 0, hoursAgo(3)],
    ['NTF-404', 'item_recovered', 'Student ID Card successfully recovered', 'Case MAT-205 closed after confirmed campus handover at North Dining Pavilion.', 'all', 'REP-L-110', 'MAT-205', 'VER-302', 1, hoursAgo(26)],
  ];

  const insertNtf = db.prepare(`
    INSERT INTO notifications (
      id, event_type, title, message, recipient_role,
      related_report_id, related_match_id, related_verification_id, is_read, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);
  for (const n of demoNotifs) {
    insertNtf.run(...n);
  }

  // Demo Agent Runs (honest seeded demonstration trace)
  const demoRuns = [
    ['AGT-501', 'WF-DEMO-1', 'Found Item Intake & Reverse Discovery', 'Vision Agent', 'Structured Visual Extraction (Demo)', 'completed', 'Demo asset demo-backpack.svg', 'Cataloged Matte Black Canvas Backpack with cobalt star pin and silver hardware', 18, 'REP-F-102', 'MAT-201', hoursAgo(6.5)],
    ['AGT-502', 'WF-DEMO-1', 'Found Item Intake & Reverse Discovery', 'Matching Agent', 'Reverse Discovery Against Lost Reports', 'completed', 'Scanned unresolved lost reports for REP-F-102', 'Discovered high-confidence match MAT-201 (REP-L-101)', 11, 'REP-F-102', 'MAT-201', hoursAgo(6.4)],
    ['AGT-503', 'WF-DEMO-1', 'Found Item Intake & Reverse Discovery', 'Notification Agent', 'Dispatch Match Alert', 'completed', 'Match MAT-201 discovered', 'Created in-app alert NTF-401 for lost item owner', 5, 'REP-L-101', 'MAT-201', hoursAgo(6.4)],
    ['AGT-504', 'WF-DEMO-2', 'Ownership Verification & Handover', 'Verification Agent', 'Compare Answers Against Sealed Evidence', 'completed', 'Evaluated 1 confidential clue for MAT-203', 'Verification verdict: VERIFIED (100% alignment)', 14, 'REP-F-106', 'MAT-203', hoursAgo(8)],
    ['AGT-505', 'WF-DEMO-2', 'Ownership Verification & Handover', 'Recovery Coordinator', 'Schedule Safe Campus Handover', 'completed', 'Transition MAT-203: verified -> handover_arranged', 'Issued pickup code FND-749A at Student Union Welcome Desk', 7, 'REP-L-105', 'MAT-203', hoursAgo(3)],
  ];

  const insertRun = db.prepare(`
    INSERT INTO agent_runs (
      id, workflow_id, workflow_name, agent_name, task_title, status,
      input_summary, output_summary, details_json, duration_ms,
      related_report_id, related_match_id, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '{}', ?, ?, ?, 1, ?)
  `);
  for (const r of demoRuns) {
    insertRun.run(...r);
  }

  return { seeded: true, count: demoReports.length };
}

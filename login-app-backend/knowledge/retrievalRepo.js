/**
 * KaamSetu Offline RAG Retrieval Layer (SIH26089)
 * Layer 2 (Retrieval): Fast local SQLite + FTS5 (BM25 + Porter stemmer) query engine
 * with multilingual Indian problem synonym expansion, device family fallback
 * (e.g. "iQOO Neo 9 Pro" -> Android Smartphone / Vivo family), and deterministic Safety-Risk Gate.
 * Production cloud builds swap SQL query execution to PostgreSQL + pgvector (postgres_pgvector_schema.sql).
 */

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = path.join(__dirname, 'kaamsetu_knowledge.db');

let dbInstance = null;

function getDb() {
  if (!fs.existsSync(DB_PATH)) {
    return null;
  }
  if (!dbInstance) {
    try {
      dbInstance = new DatabaseSync(DB_PATH, { readOnly: true });
    } catch (err) {
      console.error('[KaamSetu RAG] Failed to open SQLite DB:', err.message);
      return null;
    }
  }
  return dbInstance;
}

// High-risk deterministic safety patterns (EN + HI + TE + MR + KN + TA + PA + ML + Romanized)
// Note: ASCII terms use \b boundaries while Indic Unicode scripts match directly without \b.
const HIGH_RISK_RULES = [
  {
    category: 'electrical_mains',
    pattern: /(?:\b(?:switchboard|breaker|mcb|rccb|mains?\s*wire|short\s*circuit|spark(?:ing|s)?|arcing|burning\s*smell\s*wire|electric\s*shock|live\s*wire|panel\s*fire|bijli\s*spark|tar\s*jal)\b|करंट|स्पार्क|शॉर्ट\s*सर्किट|बिजली\s*का\s*झटका|तार\s*जल|షార్ట్\s*సర్క్యూట్|కరెంట్\s*షాక్|వైర్\s*కాలి)/i,
    reason: 'Live 230V/415V electrical arc-faults or burnt wiring carry severe shock and fire risk. Opening switchboards is strictly restricted to certified electricians.',
  },
  {
    category: 'gas_lpg_leak',
    pattern: /(?:\b(?:gas\s*leak(?:age|ing)?|lpg(?:\s*leak(?:age)?)?|cylinder\s*leak(?:age|ing)?|stove\s*gas\s*leak|regulator\s*smell|propane|methane|cooking\s*gas|gas\s*ki\s*badbu)\b|गैस\s*लीक|गैस\s*रिसाव|सिलेंडर\s*लीक|గ్యాస్\s*లీక్|గ్యాస్\s*వాసన|సిలిండర్\s*లీక్)/i,
    reason: 'Pressurized LPG/gas leaks create immediate flash-explosion danger. Turn off the regulator knob, open windows, do not touch electrical switches or flames.',
  },
  {
    category: 'refrigerant_pressurized',
    pattern: /\b(freon|refrigerant|r32|r410a|r22|ac\s*gas\s*refill|compressor\s*pipe\s*cut|fridge\s*gas\s*leak|cooling\s*coil\s*puncture|pressure\s*valve)\b/i,
    reason: 'Pressurized HVAC/refrigerator coolant lines require certified gauges, recovery pumps, and brazing equipment.',
  },
  {
    category: 'high_voltage_appliance',
    pattern: /\b(microwave\s*capacitor|magnetron|crt\s*anode|high\s*voltage\s*transformer|geyser\s*element\s*short|water\s*heater\s*shock|swollen\s*battery\s*smoke|battery\s*punctur)\b/i,
    reason: 'High-voltage capacitors or venting lithium batteries can cause lethal shock or thermal runaway.',
  },
];

// Multilingual & regional symptom normalization -> canonical English search terms
const MULTILINGUAL_EXPANSIONS = [
  [/नल्ला|नल|टोंटी|पानी\s*टपक|paani\s*tapak|nal\s*leak|neellu|నల్లా|నీరు\s*కారు|पाणी\s*गळती|ಕುళಾಯಿ|குழாய்|ਪਾਣੀ\s*ਲੀਕ|പൈപ്പ്/gi, 'plumbing faucet sink pipe water leak'],
  [/बिजली|स्विच\s*बोर्ड|तार|करंट|కరెంట్|స్విచ్|విద్యుత్|वीज|மின்சாரம்|ਬਿਜਲੀ|വൈദ്യുതി/gi, 'electrical switchboard wire breaker'],
  [/फ्रिज|रेफ्रिजरेटर|ఫ్రిజ్|కూలింగ్|ಶೀತಕ|குளிர்சாதன|ਫਰਿੱਜ|ഫ്രിഡ്ജ്/gi, 'refrigerator cooling gasket coil'],
  [/एसी|कंप्रेसर|ಏಸಿ|ఏసీ|ఏర్\s*కండిషనర్|ஏசி|ਏਸੀ|എസി/gi, 'air conditioner split ac filter cooling'],
  [/वाशिंग\s*मशीन|कपड़े\s*धोने|వాషింగ్\s*మెషిన్|వాషర్|तुमची\s*मशीन|வாஷிங்|ਵਾਸ਼ਿੰਗ|വാഷിംഗ്/gi, 'washing machine washer drain spin'],
  [/मोबाइल|फोन|बैटरी|स्क्रीन|हरी\s*लाइन|ग्रीन\s*लाइन|చార్జింగ్|ఫోన్|బ్యాటరీ|స్క్రీన్|గ్రీన్\s*లైన్|फोन|ਬੈਟਰੀ|ഫോൺ/gi, 'smartphone phone battery charging screen display'],
  [/राउटर|वाईफाई|इंटरनेट|मॉडेम|రౌటర్|వైఫై|ఇంటర్నెట్|మోడెమ్|los\s*light|pon\s*light/gi, 'wifi router modem internet network'],
  [/दरवाजा|कब्जा|लकड़ी|తలుపు|చెక్క|दार|ಕದ|கதவு|ਦਰਵਾਜ਼ਾ|വാതിൽ/gi, 'wooden door hinge carpentry'],
  [/पंप|मोटर|बोरवेल|పంపు|మోటారు|पंप|ਪੰਪ|പമ്പ്/gi, 'water pump monoblock priming motor'],
  [/गैस|चूल्हा|सिलेंडर|గ్యాస్|స్టవ్|సిలిండర్|गैस|ಗ್ಯಾಸ್|கேஸ்|ਗੈਸ|ഗ്യാസ്/gi, 'gas stove regulator lpg'],
];

// Broad category/family resolution so ANY model (seen or unseen in static snapshots) maps to its true repair domain
const DEVICE_FAMILY_HINTS = [
  { pattern: /\b(iphone|ios|apple\s*watch|airpods)\b/i, family: 'iPhone Apple', domain: 'mobile' },
  { pattern: /\b(galaxy|samsung\s*(?:a|m|f|s)\d+|s2[0-9]|z\s*fold|z\s*flip)\b/i, family: 'Samsung Android Phone', domain: 'mobile' },
  { pattern: /\b(iqoo|vivo|oppo|realme|oneplus|xiaomi|redmi|poco|nothing\s*(?:phone)?|motorola|moto|infinix|tecno|lava|honor|huawei|pixel|smartphone|android|mobile|phone)\b/i, family: 'Android Phone Smartphone', domain: 'mobile' },
  { pattern: /\b(macbook|imac|thinkpad|vivobook|zenbook|ideapad|pavilion|inspiron|victus|loq|legion|omen|predator|rog|laptop|chromebook|desktop|motherboard)\b/i, family: 'Laptop PC Computer', domain: 'computer' },
  { pattern: /\b(split\s*ac|window\s*ac|inverter\s*ac|air\s*conditioner|daikin|voltas|lloyd|bluestar|carrier\s*ac|o\s*general|hitachi\s*ac|ac\b)\b/i, family: 'Air Conditioner HVAC', domain: 'appliance' },
  { pattern: /\b(fridge|refrigerator|freezer|whirlpool|godrej|haier\s*fridge)\b/i, family: 'Refrigerator', domain: 'appliance' },
  { pattern: /\b(washing\s*machine|washer|dryer|dishwasher|microwave|geyser|water\s*heater|ro\s*purifier|purifier|chimney|induction|mixer\s*grinder)\b/i, family: 'Home Appliance Washer', domain: 'appliance' },
  { pattern: /\b(ceiling\s*fan|table\s*fan|pedestal\s*fan|exhaust\s*fan|inverter|ups|stabilizer|tube\s*light)\b/i, family: 'Home Electrical Fan Inverter', domain: 'electrical' },
  { pattern: /\b(sink|p-trap|tap|faucet|commode|toilet|flush|shower|drain|pipe|plumb)\b/i, family: 'Plumbing Faucet Sink', domain: 'plumbing' },
  { pattern: /\b(pump|borewell|monoblock|tullu|crompton\s*pump|kirloskar)\b/i, family: 'Water Pump', domain: 'agriculture' },
  { pattern: /\b(dslr|mirrorless|canon|nikon|sony\s*alpha|gopro|camera|lens|drone)\b/i, family: 'Camera', domain: 'camera' },
  { pattern: /\b(royal\s*enfield|classic\s*350|pulsar|apache|splendor|activa|jupiter|yamaha|suzuki|bajaj|hero|tvs|ktm|honda|hyundai|maruti|tata|mahindra|kia|motorcycle|bike|scooter|car|automobile)\b/i, family: 'Car Motorcycle Vehicle', domain: 'automotive' },
];

const DOMAIN_TO_FIXER_KEYWORDS = {
  plumbing: ['plumb', 'pipe', 'water', 'bath', 'sanitary', 'gas'],
  electrical: ['electr', 'wire', 'switch', 'power', 'inverter', 'solar'],
  appliance: ['ac', 'hvac', 'applianc', 'fridge', 'refriger', 'wash', 'cool', 'technician'],
  mobile: ['mobile', 'phone', 'electron', 'gadget', 'repair', 'screen', 'tech'],
  computer: ['computer', 'laptop', 'pc', 'electron', 'it', 'tech'],
  camera: ['camera', 'electron', 'optic', 'gadget', 'tech'],
  console: ['console', 'electron', 'gaming', 'tech'],
  carpentry: ['carpent', 'wood', 'door', 'furniture', 'joiner'],
  automotive: ['auto', 'car', 'bike', 'mechanic', 'motor'],
  agriculture: ['pump', 'agri', 'motor', 'borewell', 'electr', 'plumb'],
  electronics: ['electron', 'tech', 'repair', 'gadget'],
};

function expandMultilingualQuery(rawText = '') {
  let enriched = String(rawText || '').trim();
  const extraTokens = [];
  for (const [rx, eng] of MULTILINGUAL_EXPANSIONS) {
    if (rx.test(enriched)) {
      extraTokens.push(eng);
    }
  }
  const familyMatch = inferDeviceFamily(enriched);
  if (familyMatch) {
    extraTokens.push(familyMatch.family);
  }
  return {
    raw: enriched,
    normalized: `${enriched} ${extraTokens.join(' ')}`.trim(),
    familyHint: familyMatch,
  };
}

function inferDeviceFamily(text = '') {
  for (const item of DEVICE_FAMILY_HINTS) {
    if (item.pattern.test(text)) {
      return { family: item.family, domain: item.domain, matched: (text.match(item.pattern) || [''])[0] };
    }
  }
  return null;
}

function extractCleanTokens(rawQuery) {
  const words = String(rawQuery || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => (w.length >= 3 || /^\d+$/.test(w)) && !['the', 'and', 'for', 'with', 'not', 'are', 'you', 'can', 'this', 'that', 'how', 'fix', 'please', 'working', 'has', 'issue', 'problem'].includes(w));
  return [...new Set(words)].slice(0, 7);
}

function buildFtsMatchQuery(rawQuery, operator = 'OR') {
  const uniq = extractCleanTokens(rawQuery);
  if (uniq.length === 0) return '';
  return uniq.map((w) => `"${w}"*`).join(` ${operator} `);
}

function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function formatGuideRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    ifixitId: row.ifixit_id,
    title: row.title,
    deviceName: row.device_name,
    serviceDomain: row.service_domain,
    guideType: row.guide_type,
    difficulty: row.difficulty,
    riskLevel: row.risk_level,
    summary: row.summary,
    tools: safeJsonParse(row.tools_json, []),
    parts: safeJsonParse(row.parts_json, []),
    steps: safeJsonParse(row.steps_json, []),
    localMediaRef: row.local_media_ref,
    sourceType: row.source_type,
  };
}

function searchDevices(query, limit = 6) {
  const db = getDb();
  if (!db) return [];
  const { normalized } = expandMultilingualQuery(query);
  const ftsQuery = buildFtsMatchQuery(normalized);
  if (!ftsQuery) return [];

  try {
    const stmt = db.prepare(`
      SELECT d.id, d.slug, d.title, d.service_domain, d.parent_hints, d.summary,
             d.troubleshooting, d.subdevices_json, d.linked_guide_slugs_json,
             bm25(knowledge_fts, 10.0, 5.0, 2.0) AS score
      FROM knowledge_fts f
      JOIN devices d ON d.id = f.record_id
      WHERE f.record_kind = 'device' AND knowledge_fts MATCH ?
      ORDER BY score ASC
      LIMIT ?
    `);
    const rows = stmt.all(ftsQuery, limit);
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      serviceDomain: r.service_domain,
      parentHints: r.parent_hints,
      summary: r.summary,
      troubleshooting: r.troubleshooting,
      subdevices: safeJsonParse(r.subdevices_json, []),
      linkedGuides: safeJsonParse(r.linked_guide_slugs_json, []),
      score: r.score,
    }));
  } catch (err) {
    console.warn('[KaamSetu RAG] searchDevices error:', err.message);
    return [];
  }
}

function getDeviceTroubleshooting(deviceSlugOrTitle) {
  const db = getDb();
  if (!db) return null;
  try {
    const row = db.prepare(`
      SELECT * FROM devices WHERE slug = ? OR lower(title) = lower(?) LIMIT 1
    `).get(deviceSlugOrTitle, deviceSlugOrTitle);
    if (row) {
      const linked = safeJsonParse(row.linked_guide_slugs_json, []);
      const guideIds = linked.map((g) => g.id).filter(Boolean).slice(0, 6);
      let resolvedGuides = [];
      if (guideIds.length > 0) {
        const placeholders = guideIds.map(() => '?').join(',');
        resolvedGuides = db.prepare(`SELECT * FROM guides WHERE ifixit_id IN (${placeholders})`).all(...guideIds).map(formatGuideRow);
      }
      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        serviceDomain: row.service_domain,
        summary: row.summary,
        troubleshooting: row.troubleshooting,
        subdevices: safeJsonParse(row.subdevices_json, []),
        linkedGuides: resolvedGuides,
      };
    }
    const matches = searchDevices(deviceSlugOrTitle, 1);
    return matches[0] || null;
  } catch (err) {
    console.warn('[KaamSetu RAG] getDeviceTroubleshooting error:', err.message);
    return null;
  }
}

function searchGuides(query, serviceDomain = null, limit = 6) {
  const db = getDb();
  if (!db) return [];
  const { raw, normalized } = expandMultilingualQuery(query);
  const strictFts = buildFtsMatchQuery(raw, 'AND');
  const broadFts = buildFtsMatchQuery(normalized, 'OR');
  if (!broadFts) return [];

  try {
    const domainFilter = serviceDomain ? 'AND g.service_domain = ?' : '';
    const sql = `
      SELECT g.*,
             bm25(knowledge_fts, 12.0, 6.0, 2.5)
             - CASE WHEN g.source_type = 'kaamsetu_household' THEN 5.0 ELSE 0.0 END AS rank_score
      FROM knowledge_fts f
      JOIN guides g ON g.id = f.record_id
      WHERE f.record_kind = 'guide' AND knowledge_fts MATCH ? ${domainFilter}
      ORDER BY rank_score ASC
      LIMIT ?
    `;

    // First try strict AND match on raw terms so exact device+part queries (e.g. "iPhone 13 battery") rank accurately
    let rows = [];
    if (strictFts) {
      const strictParams = serviceDomain ? [strictFts, serviceDomain, limit] : [strictFts, limit];
      rows = db.prepare(sql).all(...strictParams);
    }
    if (rows.length < Math.min(2, limit)) {
      const broadParams = serviceDomain ? [broadFts, serviceDomain, limit] : [broadFts, limit];
      const broadRows = db.prepare(sql).all(...broadParams);
      const seen = new Set(rows.map((r) => r.id));
      for (const r of broadRows) {
        if (!seen.has(r.id)) {
          rows.push(r);
          seen.add(r.id);
        }
        if (rows.length >= limit) break;
      }
    }

    // Fallback without strict domain filter if empty
    if (rows.length === 0 && serviceDomain) {
      const fallbackSql = sql.replace(domainFilter, '');
      if (strictFts) rows = db.prepare(fallbackSql).all(strictFts, limit);
      if (rows.length === 0) rows = db.prepare(fallbackSql).all(broadFts, limit);
    }
    return rows.map(formatGuideRow);
  } catch (err) {
    console.warn('[KaamSetu RAG] searchGuides error:', err.message);
    return [];
  }
}

function getGuideDetails(idOrSlug) {
  const db = getDb();
  if (!db || !idOrSlug) return null;
  try {
    const val = String(idOrSlug).trim();
    const row = db.prepare(`
      SELECT * FROM guides WHERE ifixit_id = ? OR slug = ? OR CAST(id AS TEXT) = ? LIMIT 1
    `).get(val, val, val);
    return formatGuideRow(row);
  } catch (err) {
    console.warn('[KaamSetu RAG] getGuideDetails error:', err.message);
    return null;
  }
}

function checkSafetyRisk(rawText = '', retrievedGuides = [], hasSpecificSymptom = true) {
  const text = String(rawText || '');
  for (const rule of HIGH_RISK_RULES) {
    if (rule.pattern.test(text)) {
      return {
        isHighRisk: true,
        riskLevel: 'high',
        riskCategory: rule.category,
        reason: rule.reason,
        emergencySteps: [
          'Isolate mains MCB breaker or gas regulator immediately if safe to do so from a dry distance.',
          'Do not open live panels, touch bare copper conductors, or light any spark/flame.',
          'Proceed directly to Appoint a Fixer so a certified Cooperative specialist handles it safely.',
        ],
      };
    }
  }
  const topGuide = (retrievedGuides || [])[0];
  if (hasSpecificSymptom && topGuide && topGuide.riskLevel === 'high') {
    return {
      isHighRisk: true,
      riskLevel: 'high',
      riskCategory: topGuide.serviceDomain || 'hazardous_repair',
      reason: `${topGuide.title}: flagged high-risk in KaamSetu safety index.`,
      emergencySteps: (topGuide.steps || []).map((s) => s.instruction),
    };
  }
  return { isHighRisk: false, riskLevel: 'low', riskCategory: 'safe_or_moderate', reason: '' };
}

function findMatchingFixers(fixers = [], serviceDomain = 'electronics') {
  const keywords = DOMAIN_TO_FIXER_KEYWORDS[serviceDomain] || DOMAIN_TO_FIXER_KEYWORDS.electronics;
  const scored = (fixers || []).map((f) => {
    const hay = `${f.profession || ''} ${f.category || ''} ${f.skills || ''} ${f.bio || ''} ${f.specialization || ''}`.toLowerCase();
    let score = 0;
    for (const kw of keywords) {
      if (hay.includes(kw)) score += 10;
    }
    if (f.certified || f.skill_badge_level) score += 3;
    return { fixer: f, matchScore: score };
  });
  scored.sort((a, b) => b.matchScore - a.matchScore);
  const directMatches = scored.filter((s) => s.matchScore >= 10).map((s) => s.fixer);
  return {
    matchedDomain: serviceDomain,
    directSpecialistCount: directMatches.length,
    recommendedFixers: directMatches.length > 0 ? directMatches : scored.slice(0, 5).map((s) => s.fixer),
  };
}

async function hybridSearch(query, domainHint = '', topK = 8) {
  const cleanQ = String(query || '').trim();
  const { normalized, familyHint } = expandMultilingualQuery(cleanQ);
  const effectiveDomain = domainHint || (familyHint && familyHint.domain) || '';
  const mlUrl = process.env.RAG_ML_URL || 'http://127.0.0.1:5055';

  try {
    const res = await fetch(`${mlUrl}/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: normalized || cleanQ, domainHint: effectiveDomain, topK }),
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const payload = await res.json();
      return {
        engine: 'ml-clf + faiss-vector + sqlite-fts5-rrf',
        predictedDomain: effectiveDomain || payload.predictedDomain,
        domainConfidence: payload.domainConfidence,
        guides: payload.guides || [],
        devices: payload.devices || [],
        latencyMs: payload.latencyMs,
      };
    }
  } catch {
    // Graceful local FTS5 fallback if Python ML microservice is not running
  }

  return {
    engine: 'sqlite-fts5-fallback',
    predictedDomain: effectiveDomain || 'electronics',
    domainConfidence: familyHint ? 0.85 : 0.5,
    guides: searchGuides(normalized || cleanQ, effectiveDomain || null, topK),
    devices: searchDevices(normalized || cleanQ, 5),
    latencyMs: 0,
  };
}

function getKnowledgeStats() {
  const db = getDb();
  if (!db) {
    return { ready: false, dbPath: DB_PATH, devices: 0, guides: 0 };
  }
  try {
    const dev = db.prepare('SELECT COUNT(*) AS cnt FROM devices').get();
    const gui = db.prepare('SELECT COUNT(*) AS cnt FROM guides').get();
    return {
      ready: true,
      dbPath: DB_PATH,
      devices: dev ? dev.cnt : 0,
      guides: gui ? gui.cnt : 0,
    };
  } catch (err) {
    return { ready: false, error: err.message, devices: 0, guides: 0 };
  }
}

module.exports = {
  searchDevices,
  getDeviceTroubleshooting,
  searchGuides,
  hybridSearch,
  getGuideDetails,
  checkSafetyRisk,
  findMatchingFixers,
  expandMultilingualQuery,
  inferDeviceFamily,
  getKnowledgeStats,
};

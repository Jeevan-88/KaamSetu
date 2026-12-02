const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_FILE = path.join(__dirname, 'local-db.json');

/**
 * Build initial seeded records for KaamSetu cooperative platform.
 */
function createSeedData() {
  const userHash = bcrypt.hashSync('User@1234', 10);
  const fixerHash = bcrypt.hashSync('Fixer@1234', 10);

  return {
    users: [
      {
        ID: 1,
        u_username: 'demo_user',
        email: 'user@kaamsetu.local',
        password: userHash,
        firstName: 'Aarav',
        lastName: 'Sharma',
        mobileNumber: '9876543210',
        NICnumber: 'USER-1001',
        address: '42 MG Road, Bengaluru',
        img: '5.jpeg',
      },
    ],
    serviceproviderprofile: [
      {
        ID: 1,
        username: 'demo_fixer',
        email: 'fixer@kaamsetu.local',
        password: fixerHash,
        firstName: 'Rajesh',
        lastName: 'Kumar',
        JobTitle: 'Plumber',
        mobileNumber: '9123456780',
        NICnumber: 'FIX-2001',
        address: '15 Indiranagar, Bengaluru',
        qualification: 'Certified Master Plumber',
        Description: 'Experienced plumber for leak repairs, pipe fitting, and bathroom installations.',
        img: '1.jpg',
        certificationTier: 'Master Certified',
        certScore: 94,
        completedJobs: 38,
        rating: 4.9,
      },
      {
        ID: 2,
        username: 'alex_electrician',
        email: 'alex@kaamsetu.local',
        password: fixerHash,
        firstName: 'Alex',
        lastName: 'Fernandes',
        JobTitle: 'Electrician',
        mobileNumber: '9123456781',
        NICnumber: 'FIX-2002',
        address: '22 Koramangala, Bengaluru',
        qualification: 'Licensed Electrical Technician',
        Description: 'Wiring, circuit breakers, ceiling fans, and smart home electrical setup.',
        img: '2.jpg',
        certificationTier: 'Master Certified',
        certScore: 91,
        completedJobs: 42,
        rating: 4.8,
      },
      {
        ID: 3,
        username: 'priya_carpenter',
        email: 'priya@kaamsetu.local',
        password: fixerHash,
        firstName: 'Priya',
        lastName: 'Nair',
        JobTitle: 'Carpenter',
        mobileNumber: '9123456782',
        NICnumber: 'FIX-2003',
        address: '8 Jayanagar, Bengaluru',
        qualification: 'Custom Furniture & Woodwork Specialist',
        Description: 'Door repairs, modular shelving, cabinet fitting, and wood restoration.',
        img: '3.jpg',
        certificationTier: 'Verified Tier 1',
        certScore: 86,
        completedJobs: 27,
        rating: 4.8,
      },
      {
        ID: 4,
        username: 'vikram_ac',
        email: 'vikram@kaamsetu.local',
        password: fixerHash,
        firstName: 'Vikram',
        lastName: 'Patel',
        JobTitle: 'AC & Appliance Repair',
        mobileNumber: '9123456783',
        NICnumber: 'FIX-2004',
        address: '19 Whitefield, Bengaluru',
        qualification: 'HVAC Certified Technician',
        Description: 'Split AC servicing, gas refill, refrigerator and washing machine repair.',
        img: '4.jpg',
        certificationTier: 'Verified Tier 1',
        certScore: 88,
        completedJobs: 31,
        rating: 4.7,
      },
    ],
    approvedserviceprovider: [
      {
        ID: 101,
        username: 'pending_painter',
        email: 'painter@kaamsetu.local',
        password: fixerHash,
        firstName: 'Kiran',
        lastName: 'Rao',
        JobTitle: 'House Painter',
        mobileNumber: '9123456789',
        NICnumber: 'FIX-2099',
        address: '10 HSR Layout, Bengaluru',
        qualification: 'Interior & Exterior Finishing Specialist',
        Description: 'Waterproofing, texture walls, and full-home painting.',
        img: '6.jpeg',
        certificationTier: 'Pending Verification',
        certScore: 0,
      },
    ],
    bookings: [
      {
        booking_id: 1,
        u_username: 'demo_user',
        username: 'demo_fixer',
        booking_date: '2026-12-05',
        booking_time: '11:00',
        message: 'Kitchen sink pipe leak check',
        contactnumber: '9876543210',
        contactnumer: '9876543210',
      },
    ],
    admin: [
      {
        ID: 1,
        username: 'admin',
        password: 'Admin@1234',
      },
    ],
    documents: [],
    diagnosisSessions: [],
    bidRequests: [
      {
        bidId: 'BID-1001',
        u_username: 'demo_user',
        customerName: 'Aarav Sharma',
        customerPhone: '9876543210',
        customerAddress: '42 MG Road, Bengaluru',
        title: 'Kitchen Sink P-Trap Washer Replacement',
        category: 'Plumber',
        description: 'Water dripping slowly beneath the kitchen sink drain joint.',
        aiSummary: '[SAFE] Kitchen Sink P-Trap Washer Replacement — Verified cooperative check requested.',
        imageDataUrl: null,
        safetyLevel: 'safe',
        customerBudget: 200,
        preferredDate: '2026-12-12',
        preferredSlot: '11:00',
        status: 'countered',
        assignedFixer: null,
        finalAmount: null,
        bids: [
          {
            offerId: 'OFF-1',
            username: 'demo_fixer',
            fixerName: 'Rajesh Kumar',
            jobTitle: 'Plumber',
            tier: 'Master Certified',
            amount: 200,
            note: 'Can fix with fresh silicone washer and PTFE seal within 30 mins.',
            status: 'active',
            createdAt: '2026-11-28T16:30:00.000Z',
          },
        ],
        createdAt: '2026-11-28T16:25:00.000Z',
      },
    ],
    transactions: [
      {
        txId: 'TXN-9001',
        orderId: 'order_coop_9001',
        paymentId: 'pay_coop_9001',
        bidId: 'BID-0999',
        u_username: 'demo_user',
        fixerUsername: 'demo_fixer',
        grossAmount: 300,
        fixerPayout: 276,
        coopOpsFee: 15,
        warrantyContribution: 9,
        status: 'settled',
        createdAt: '2026-11-25T10:15:00.000Z',
      },
    ],
    warrantyPool: {
      balance: 4850,
      totalContributed: 5450,
      totalClaimed: 600,
      claims: [
        {
          claimId: 'CLM-301',
          txId: 'TXN-9001',
          u_username: 'demo_user',
          fixerUsername: 'demo_fixer',
          reason: 'Follow-up washer seal check requested within 7-day warranty window',
          amount: 150,
          status: 'pending',
          createdAt: '2026-11-27T09:00:00.000Z',
        },
      ],
    },
    certifications: [],
    chatMessages: [],
    notifications: [],
  };
}

function ensureStoreDefaults(store) {
  const seed = createSeedData();
  for (const key of Object.keys(seed)) {
    if (store[key] === undefined) {
      store[key] = seed[key];
    }
  }
  store.serviceproviderprofile = (store.serviceproviderprofile || []).map((p, idx) => ({
    certificationTier: idx < 2 ? 'Master Certified' : 'Verified Tier 1',
    certScore: 88,
    completedJobs: 24,
    rating: 4.8,
    ...p,
  }));
  return store;
}

let storeSyncHook = null;
let suppressSync = false;

function setStoreSyncHook(fn) {
  storeSyncHook = typeof fn === 'function' ? fn : null;
}

function setLiveStoreSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return;
  const normalized = ensureStoreDefaults({ ...snapshot });
  suppressSync = true;
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(normalized, null, 2), 'utf8');
  } finally {
    suppressSync = false;
  }
}

function loadStore() {
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedData();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  return ensureStoreDefaults(parsed);
}

function saveStore(store) {
  fs.writeFileSync(DB_FILE, JSON.stringify(store, null, 2), 'utf8');
  if (!suppressSync && storeSyncHook) {
    try {
      storeSyncHook(store);
    } catch (err) {
      console.warn('[KaamSetu Store Sync] warning:', err.message);
    }
  }
}

function mutateStore(mutator) {
  const store = loadStore();
  const result = mutator(store);
  saveStore(store);
  return result;
}

function nextNumericId(rows, idField) {
  const maxId = rows.reduce((max, row) => Math.max(max, Number(row[idField]) || 0), 0);
  return maxId + 1;
}

function pickFields(row, fields) {
  const result = {};
  for (const field of fields) {
    result[field] = row[field] !== undefined ? row[field] : null;
  }
  return result;
}

function normalizeTableName(raw) {
  const key = raw.toLowerCase();
  if (key === 'serviceproviderprofile') return 'serviceproviderprofile';
  if (key === 'approvedserviceprovider') return 'approvedserviceprovider';
  if (key === 'users') return 'users';
  if (key === 'bookings') return 'bookings';
  if (key === 'admin') return 'admin';
  if (key === 'documents') return 'documents';
  return key;
}

function findMatchingValue(row, col) {
  const lower = col.toLowerCase();
  const key = Object.keys(row).find((k) => k.toLowerCase() === lower);
  return key ? row[key] : undefined;
}

/**
 * Execute a parameterized SQL statement used by server.js against the JSON store.
 */
function executeSql(store, sql, params) {
  const trimmed = sql.trim().replace(/\s+/g, ' ');
  const upper = trimmed.toUpperCase();

  let match = trimmed.match(/^INSERT INTO (\w+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)$/i);
  if (match) {
    const table = normalizeTableName(match[1]);
    const cols = match[2].split(',').map((c) => c.trim());
    const rows = store[table];
    const record = {};

    cols.forEach((col, i) => {
      record[col] = params[i];
    });

    if (table === 'serviceproviderprofile' || table === 'approvedserviceprovider') {
      const dup = rows.some(
        (r) =>
          (record.username && r.username === record.username) ||
          (record.email && r.email === record.email)
      );
      if (dup) {
        const err = new Error('Duplicate entry');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
      record.ID = record.ID || nextNumericId(rows, 'ID');
      record.firstName = record.firstName || record.username;
      record.lastName = record.lastName || '';
      record.JobTitle = record.JobTitle || 'Service Provider';
      record.Description = record.Description || 'Available for home service appointments.';
      record.img = record.img || '1.jpg';
      record.certificationTier = record.certificationTier || 'Member';
      record.certScore = record.certScore || 0;
      record.completedJobs = record.completedJobs || 0;
      record.rating = record.rating || 4.7;
    } else if (table === 'users') {
      const dup = rows.some(
        (r) =>
          (record.u_username && r.u_username === record.u_username) ||
          (record.email && r.email === record.email)
      );
      if (dup) {
        const err = new Error('Duplicate entry');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
      record.ID = record.ID || nextNumericId(rows, 'ID');
      record.firstName = record.firstName || record.u_username;
      record.lastName = record.lastName || '';
      record.img = record.img || '5.jpeg';
    } else if (table === 'bookings') {
      const user = store.users.find((u) => u.u_username === record.u_username);
      const phone = (user && user.mobileNumber) || 'Not provided';
      record.booking_id = nextNumericId(rows, 'booking_id');
      record.message = record.message || 'Scheduled appointment';
      record.contactnumber = record.contactnumber || phone;
      record.contactnumer = record.contactnumer || phone;
    } else if (table === 'documents') {
      record.id = nextNumericId(rows, 'id');
    }

    rows.push(record);
    return { insertId: record.ID || record.booking_id || record.id, affectedRows: 1 };
  }

  match = trimmed.match(/^INSERT INTO (\w+)\s+SET\s+\?$/i);
  if (match) {
    const table = normalizeTableName(match[1]);
    const rows = store[table];
    const data = Object.assign({}, params[0]);
    if (table === 'bookings') {
      data.booking_id = data.booking_id || nextNumericId(rows, 'booking_id');
    } else {
      data.ID = data.ID || nextNumericId(rows, 'ID');
    }
    rows.push(data);
    return { affectedRows: 1 };
  }

  match = trimmed.match(/^SELECT\s+(.+?)\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+))?$/i);
  if (match) {
    const selectPart = match[1].trim();
    const table = normalizeTableName(match[2]);
    const wherePart = match[3];
    let rows = store[table] || [];

    if (wherePart) {
      const clauses = wherePart.split(/\s+AND\s+/i).map((c) => c.trim());
      rows = rows.filter((row) =>
        clauses.every((clause, idx) => {
          const eqMatch = clause.match(/^(\w+)\s*=\s*\?$/);
          if (!eqMatch) return false;
          const actual = findMatchingValue(row, eqMatch[1]);
          return String(actual) === String(params[idx]);
        })
      );
    }

    if (selectPart === '*') {
      return rows.map((r) => Object.assign({}, r));
    }
    const cols = selectPart.split(',').map((c) => c.trim());
    return rows.map((r) => pickFields(r, cols));
  }

  match = trimmed.match(/^UPDATE\s+(\w+)\s+SET\s+\?\s+WHERE\s+(\w+)\s*=\s*\?$/i);
  if (match) {
    const table = normalizeTableName(match[1]);
    const whereCol = match[2];
    const updates = params[0] || {};
    const whereVal = params[1];
    const rows = store[table] || [];
    let affectedRows = 0;

    rows.forEach((row) => {
      if (String(findMatchingValue(row, whereCol)) === String(whereVal)) {
        Object.assign(row, updates);
        affectedRows += 1;
      }
    });
    return { affectedRows };
  }

  match = trimmed.match(/^UPDATE\s+(\w+)\s+SET\s+(\w+)\s*=\s*\?\s+WHERE\s+(\w+)\s*=\s*\?$/i);
  if (match) {
    const table = normalizeTableName(match[1]);
    const setCol = match[2];
    const whereCol = match[3];
    const rows = store[table] || [];
    let affectedRows = 0;

    rows.forEach((row) => {
      if (String(findMatchingValue(row, whereCol)) === String(params[1])) {
        row[setCol] = params[0];
        affectedRows += 1;
      }
    });
    return { affectedRows };
  }

  match = trimmed.match(/^DELETE\s+FROM\s+(\w+)\s+WHERE\s+(\w+)\s*=\s*\?$/i);
  if (match) {
    const table = normalizeTableName(match[1]);
    const whereCol = match[2];
    const rows = store[table] || [];
    const targetVal = Array.isArray(params) ? params[0] : params;
    const before = rows.length;
    store[table] = rows.filter(
      (row) => String(findMatchingValue(row, whereCol)) !== String(targetVal)
    );
    return { affectedRows: before - store[table].length };
  }

  throw new Error(`Unsupported local query (${upper}): ${trimmed}`);
}

/**
 * Create a mysql2-compatible query adapter backed by local-db.json.
 */
function createLocalDb() {
  let store = loadStore();

  return {
    query(sql, paramsOrCallback, maybeCallback) {
      let params = [];
      let callback = maybeCallback;
      if (typeof paramsOrCallback === 'function') {
        callback = paramsOrCallback;
      } else if (paramsOrCallback !== undefined) {
        params = Array.isArray(paramsOrCallback) ? paramsOrCallback : [paramsOrCallback];
      }

      try {
        store = loadStore();
        const result = executeSql(store, sql, params);
        saveStore(store);
        if (callback) callback(null, result);
      } catch (err) {
        if (callback) callback(err);
      }
    },
    beginTransaction(cb) {
      if (cb) cb(null);
    },
    commit(cb) {
      saveStore(store);
      if (cb) cb(null);
    },
    rollback(cb) {
      store = loadStore();
      if (cb) cb(null);
    },
  };
}

module.exports = {
  createLocalDb,
  createSeedData,
  loadStore,
  saveStore,
  mutateStore,
  setLiveStoreSnapshot,
  setStoreSyncHook,
};

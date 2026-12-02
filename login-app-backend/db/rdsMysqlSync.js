const mysql = require('mysql2/promise');

let pool = null;
let rdsConnected = false;
let syncQueue = Promise.resolve();

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    ID INT AUTO_INCREMENT PRIMARY KEY,
    u_username VARCHAR(120) UNIQUE NOT NULL,
    email VARCHAR(190) NOT NULL,
    password VARCHAR(255) NOT NULL,
    firstName VARCHAR(120) DEFAULT '',
    lastName VARCHAR(120) DEFAULT '',
    mobileNumber VARCHAR(40) DEFAULT '',
    NICnumber VARCHAR(80) DEFAULT '',
    address VARCHAR(255) DEFAULT '',
    img VARCHAR(120) DEFAULT '5.jpeg',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS serviceproviderprofile (
    ID INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(120) UNIQUE NOT NULL,
    email VARCHAR(190) NOT NULL,
    password VARCHAR(255) NOT NULL,
    firstName VARCHAR(120) DEFAULT '',
    lastName VARCHAR(120) DEFAULT '',
    JobTitle VARCHAR(120) DEFAULT 'Service Provider',
    mobileNumber VARCHAR(40) DEFAULT '',
    NICnumber VARCHAR(80) DEFAULT '',
    address VARCHAR(255) DEFAULT '',
    qualification VARCHAR(255) DEFAULT '',
    Description TEXT,
    img VARCHAR(120) DEFAULT '1.jpg',
    certificationTier VARCHAR(80) DEFAULT 'Member',
    certScore INT DEFAULT 0,
    completedJobs INT DEFAULT 0,
    rating DECIMAL(3,1) DEFAULT 4.8,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS approvedserviceprovider (
    ID INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(120) UNIQUE NOT NULL,
    email VARCHAR(190) NOT NULL,
    password VARCHAR(255) NOT NULL,
    firstName VARCHAR(120) DEFAULT '',
    lastName VARCHAR(120) DEFAULT '',
    JobTitle VARCHAR(120) DEFAULT 'Service Provider',
    mobileNumber VARCHAR(40) DEFAULT '',
    NICnumber VARCHAR(80) DEFAULT '',
    address VARCHAR(255) DEFAULT '',
    qualification VARCHAR(255) DEFAULT '',
    Description TEXT,
    img VARCHAR(120) DEFAULT '6.jpeg',
    certificationTier VARCHAR(80) DEFAULT 'Pending Verification',
    certScore INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS bookings (
    booking_id INT AUTO_INCREMENT PRIMARY KEY,
    u_username VARCHAR(120) NOT NULL,
    username VARCHAR(120) NOT NULL,
    booking_date VARCHAR(64) NOT NULL,
    booking_time VARCHAR(32) NOT NULL,
    message TEXT,
    contactnumber VARCHAR(64) DEFAULT '',
    contactnumer VARCHAR(64) DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS admin (
    ID INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(120) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    NICphoto VARCHAR(255) DEFAULT NULL,
    accreditation VARCHAR(255) DEFAULT NULL,
    policeclearence VARCHAR(255) DEFAULT NULL,
    size BIGINT DEFAULT 0,
    mimetype VARCHAR(120) DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS ks_bids (
    bid_id VARCHAR(64) PRIMARY KEY,
    u_username VARCHAR(120) NOT NULL,
    customer_name VARCHAR(190) DEFAULT '',
    customer_phone VARCHAR(64) DEFAULT NULL,
    customer_address VARCHAR(255) DEFAULT NULL,
    latitude DOUBLE DEFAULT NULL,
    longitude DOUBLE DEFAULT NULL,
    privacy_unlocked TINYINT(1) DEFAULT 0,
    address_shared TINYINT(1) DEFAULT 0,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(120) DEFAULT 'General Service',
    service_domain VARCHAR(80) DEFAULT 'electronics',
    matched_specialists_count INT DEFAULT 0,
    description TEXT,
    ai_summary TEXT,
    diy_attempt_summary TEXT,
    image_data_url LONGTEXT,
    visual_annotations_json LONGTEXT,
    safety_level VARCHAR(40) DEFAULT 'caution',
    customer_budget INT NOT NULL DEFAULT 60,
    preferred_date VARCHAR(64) DEFAULT '',
    preferred_slot VARCHAR(32) DEFAULT '11:00',
    status VARCHAR(40) DEFAULT 'open',
    assigned_fixer VARCHAR(120) DEFAULT NULL,
    final_amount INT DEFAULT NULL,
    work_done_at VARCHAR(64) DEFAULT NULL,
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS ks_bid_offers (
    offer_id VARCHAR(64) PRIMARY KEY,
    bid_id VARCHAR(64) NOT NULL,
    username VARCHAR(120) NOT NULL,
    fixer_name VARCHAR(190) DEFAULT '',
    job_title VARCHAR(120) DEFAULT '',
    tier VARCHAR(80) DEFAULT 'Verified Tier 1',
    amount INT NOT NULL,
    note TEXT,
    status VARCHAR(40) DEFAULT 'active',
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS ks_chat_messages (
    msg_id VARCHAR(64) PRIMARY KEY,
    bid_id VARCHAR(64) NOT NULL,
    sender_role VARCHAR(32) NOT NULL,
    sender_username VARCHAR(120) NOT NULL,
    sender_name VARCHAR(190) DEFAULT '',
    text TEXT NOT NULL,
    msg_type VARCHAR(32) DEFAULT 'text',
    lat DOUBLE DEFAULT NULL,
    lng DOUBLE DEFAULT NULL,
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS ks_notifications (
    notif_id VARCHAR(64) PRIMARY KEY,
    recipient_role VARCHAR(32) NOT NULL,
    recipient_username VARCHAR(120) NOT NULL,
    bid_id VARCHAR(64) DEFAULT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    is_read TINYINT(1) DEFAULT 0,
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS ks_transactions (
    tx_id VARCHAR(64) PRIMARY KEY,
    order_id VARCHAR(120) DEFAULT '',
    payment_id VARCHAR(120) DEFAULT '',
    upi_ref VARCHAR(120) DEFAULT '',
    payment_method VARCHAR(40) DEFAULT 'upi_qr',
    bid_id VARCHAR(64) DEFAULT NULL,
    u_username VARCHAR(120) NOT NULL,
    fixer_username VARCHAR(120) NOT NULL,
    gross_amount INT NOT NULL,
    fixer_payout INT NOT NULL,
    coop_ops_fee INT NOT NULL,
    warranty_contribution INT NOT NULL,
    status VARCHAR(40) DEFAULT 'settled',
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS ks_warranty_pool_state (
    id INT PRIMARY KEY,
    balance INT DEFAULT 4850,
    total_contributed INT DEFAULT 5450,
    total_claimed INT DEFAULT 600
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS ks_warranty_claims (
    claim_id VARCHAR(64) PRIMARY KEY,
    tx_id VARCHAR(120) DEFAULT '',
    u_username VARCHAR(120) NOT NULL,
    fixer_username VARCHAR(120) DEFAULT '',
    reason TEXT NOT NULL,
    amount INT NOT NULL,
    status VARCHAR(40) DEFAULT 'pending',
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS ks_certifications (
    cert_id VARCHAR(64) PRIMARY KEY,
    username VARCHAR(120) NOT NULL,
    category VARCHAR(120) DEFAULT '',
    score INT DEFAULT 0,
    tier VARCHAR(80) DEFAULT 'Member',
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

function safeParseJson(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function createRdsPoolIfConfigured() {
  if (!process.env.DB_HOST) return null;
  if (pool) return pool;
  pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'admin',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kaamsetu',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  });
  return pool;
}

async function seedIfEmpty(conn, seedData) {
  const [uRows] = await conn.query('SELECT COUNT(*) AS cnt FROM users');
  if (Number(uRows[0]?.cnt || 0) === 0) {
    for (const u of seedData.users || []) {
      await conn.query(
        'INSERT IGNORE INTO users (u_username, email, password, firstName, lastName, mobileNumber, NICnumber, address, img) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [u.u_username, u.email, u.password, u.firstName || '', u.lastName || '', u.mobileNumber || '', u.NICnumber || '', u.address || '', u.img || '5.jpeg']
      );
    }
  }

  const [spRows] = await conn.query('SELECT COUNT(*) AS cnt FROM serviceproviderprofile');
  if (Number(spRows[0]?.cnt || 0) === 0) {
    for (const p of seedData.serviceproviderprofile || []) {
      await conn.query(
        'INSERT IGNORE INTO serviceproviderprofile (username, email, password, firstName, lastName, JobTitle, mobileNumber, NICnumber, address, qualification, Description, img, certificationTier, certScore, completedJobs, rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          p.username,
          p.email,
          p.password,
          p.firstName || '',
          p.lastName || '',
          p.JobTitle || 'Service Provider',
          p.mobileNumber || '',
          p.NICnumber || '',
          p.address || '',
          p.qualification || '',
          p.Description || '',
          p.img || '1.jpg',
          p.certificationTier || 'Verified Tier 1',
          p.certScore || 85,
          p.completedJobs || 0,
          p.rating || 4.8,
        ]
      );
    }
  }

  const [apRows] = await conn.query('SELECT COUNT(*) AS cnt FROM approvedserviceprovider');
  if (Number(apRows[0]?.cnt || 0) === 0) {
    for (const p of seedData.approvedserviceprovider || []) {
      await conn.query(
        'INSERT IGNORE INTO approvedserviceprovider (username, email, password, firstName, lastName, JobTitle, mobileNumber, NICnumber, address, qualification, Description, img, certificationTier, certScore) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [p.username, p.email, p.password, p.firstName || '', p.lastName || '', p.JobTitle || '', p.mobileNumber || '', p.NICnumber || '', p.address || '', p.qualification || '', p.Description || '', p.img || '6.jpeg', p.certificationTier || 'Pending Verification', p.certScore || 0]
      );
    }
  }

  const [admRows] = await conn.query('SELECT COUNT(*) AS cnt FROM admin');
  if (Number(admRows[0]?.cnt || 0) === 0) {
    for (const a of seedData.admin || []) {
      await conn.query('INSERT IGNORE INTO admin (username, password) VALUES (?, ?)', [a.username, a.password]);
    }
  }

  const [bkRows] = await conn.query('SELECT COUNT(*) AS cnt FROM bookings');
  if (Number(bkRows[0]?.cnt || 0) === 0) {
    for (const b of seedData.bookings || []) {
      await conn.query(
        'INSERT INTO bookings (u_username, username, booking_date, booking_time, message, contactnumber, contactnumer) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [b.u_username, b.username, b.booking_date, b.booking_time, b.message || '', b.contactnumber || '', b.contactnumer || '']
      );
    }
  }

  const [wpRows] = await conn.query('SELECT COUNT(*) AS cnt FROM ks_warranty_pool_state');
  if (Number(wpRows[0]?.cnt || 0) === 0) {
    const wp = seedData.warrantyPool || { balance: 4850, totalContributed: 5450, totalClaimed: 600 };
    await conn.query('INSERT IGNORE INTO ks_warranty_pool_state (id, balance, total_contributed, total_claimed) VALUES (1, ?, ?, ?)', [
      wp.balance || 4850,
      wp.totalContributed || 5450,
      wp.totalClaimed || 600,
    ]);
    for (const c of wp.claims || []) {
      await conn.query(
        'INSERT IGNORE INTO ks_warranty_claims (claim_id, tx_id, u_username, fixer_username, reason, amount, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [c.claimId, c.txId, c.u_username, c.fixerUsername || '', c.reason, c.amount, c.status, c.createdAt]
      );
    }
  }

  const [bidRows] = await conn.query('SELECT COUNT(*) AS cnt FROM ks_bids');
  if (Number(bidRows[0]?.cnt || 0) === 0) {
    await persistCoopSnapshot(conn, seedData);
  }
}

async function persistCoopSnapshot(conn, store) {
  for (const job of store.bidRequests || []) {
    await conn.query(
      `INSERT INTO ks_bids (
        bid_id, u_username, customer_name, customer_phone, customer_address, latitude, longitude,
        privacy_unlocked, address_shared, title, category, service_domain, matched_specialists_count,
        description, ai_summary, diy_attempt_summary, image_data_url, visual_annotations_json,
        safety_level, customer_budget, preferred_date, preferred_slot, status, assigned_fixer,
        final_amount, work_done_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        customer_phone = VALUES(customer_phone),
        customer_address = VALUES(customer_address),
        latitude = VALUES(latitude),
        longitude = VALUES(longitude),
        privacy_unlocked = VALUES(privacy_unlocked),
        address_shared = VALUES(address_shared),
        status = VALUES(status),
        assigned_fixer = VALUES(assigned_fixer),
        final_amount = VALUES(final_amount),
        work_done_at = VALUES(work_done_at)`,
      [
        job.bidId,
        job.u_username,
        job.customerName || '',
        job.customerPhone || null,
        job.customerAddress || null,
        job.latitude ?? null,
        job.longitude ?? null,
        job.privacyUnlocked ? 1 : 0,
        job.addressShared ? 1 : 0,
        job.title,
        job.category || 'General Service',
        job.serviceDomain || 'electronics',
        job.matchedSpecialistsCount || 0,
        job.description || '',
        job.aiSummary || '',
        job.diyAttemptSummary || '',
        job.imageDataUrl || null,
        job.visualAnnotations ? JSON.stringify(job.visualAnnotations) : null,
        job.safetyLevel || 'caution',
        Number(job.customerBudget) || 60,
        job.preferredDate || '',
        job.preferredSlot || '11:00',
        job.status || 'open',
        job.assignedFixer || null,
        job.finalAmount ?? null,
        job.workDoneAt || null,
        job.createdAt || new Date().toISOString(),
      ]
    );

    for (const o of job.bids || []) {
      await conn.query(
        `INSERT INTO ks_bid_offers (offer_id, bid_id, username, fixer_name, job_title, tier, amount, note, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE amount = VALUES(amount), note = VALUES(note), status = VALUES(status)`,
        [o.offerId, job.bidId, o.username, o.fixerName || '', o.jobTitle || '', o.tier || 'Verified Tier 1', o.amount, o.note || '', o.status || 'active', o.createdAt || new Date().toISOString()]
      );
    }
  }

  for (const m of store.chatMessages || []) {
    await conn.query(
      `INSERT IGNORE INTO ks_chat_messages (msg_id, bid_id, sender_role, sender_username, sender_name, text, msg_type, lat, lng, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [m.msgId, m.bidId, m.senderRole, m.senderUsername, m.senderName || '', m.text, m.msgType || 'text', m.lat ?? null, m.lng ?? null, m.createdAt]
    );
  }

  for (const n of store.notifications || []) {
    await conn.query(
      `INSERT INTO ks_notifications (notif_id, recipient_role, recipient_username, bid_id, title, message, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE is_read = VALUES(is_read)`,
      [n.notifId, n.recipientRole, n.recipientUsername, n.bidId || null, n.title, n.message, n.isRead ? 1 : 0, n.createdAt]
    );
  }

  for (const tx of store.transactions || []) {
    await conn.query(
      `INSERT IGNORE INTO ks_transactions (tx_id, order_id, payment_id, upi_ref, payment_method, bid_id, u_username, fixer_username, gross_amount, fixer_payout, coop_ops_fee, warranty_contribution, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tx.txId,
        tx.orderId || '',
        tx.paymentId || '',
        tx.upiRef || '',
        tx.paymentMethod || 'upi_qr',
        tx.bidId || null,
        tx.u_username,
        tx.fixerUsername,
        tx.grossAmount,
        tx.fixerPayout,
        tx.coopOpsFee,
        tx.warrantyContribution,
        tx.status || 'settled',
        tx.createdAt,
      ]
    );
  }

  if (store.warrantyPool) {
    await conn.query(
      `UPDATE ks_warranty_pool_state SET balance = ?, total_contributed = ?, total_claimed = ? WHERE id = 1`,
      [store.warrantyPool.balance || 0, store.warrantyPool.totalContributed || 0, store.warrantyPool.totalClaimed || 0]
    );
    for (const c of store.warrantyPool.claims || []) {
      await conn.query(
        `INSERT INTO ks_warranty_claims (claim_id, tx_id, u_username, fixer_username, reason, amount, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status = VALUES(status)`,
        [c.claimId, c.txId || '', c.u_username, c.fixerUsername || '', c.reason, c.amount, c.status, c.createdAt]
      );
    }
  }

  for (const cert of store.certifications || []) {
    await conn.query(
      `INSERT IGNORE INTO ks_certifications (cert_id, username, category, score, tier, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [cert.certId, cert.username, cert.category || '', cert.score || 0, cert.tier || 'Member', cert.createdAt]
    );
  }

  for (const p of store.serviceproviderprofile || []) {
    await conn.query(
      `UPDATE serviceproviderprofile SET certificationTier = ?, certScore = ?, completedJobs = ?, rating = ? WHERE username = ?`,
      [p.certificationTier || 'Verified Tier 1', p.certScore || 0, p.completedJobs || 0, p.rating || 4.8, p.username]
    );
  }

  for (const b of store.bookings || []) {
    if (b.booking_id) {
      await conn.query(
        `INSERT IGNORE INTO bookings (booking_id, u_username, username, booking_date, booking_time, message, contactnumber, contactnumer)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [b.booking_id, b.u_username, b.username, b.booking_date || '', b.booking_time || '', b.message || '', b.contactnumber || '', b.contactnumer || '']
      );
    }
  }
}

async function hydrateFromRds(conn) {
  const [users] = await conn.query('SELECT * FROM users ORDER BY ID ASC');
  const [providers] = await conn.query('SELECT * FROM serviceproviderprofile ORDER BY ID ASC');
  const [approved] = await conn.query('SELECT * FROM approvedserviceprovider ORDER BY ID ASC');
  const [bookings] = await conn.query('SELECT * FROM bookings ORDER BY booking_id ASC');
  const [admins] = await conn.query('SELECT * FROM admin ORDER BY ID ASC');
  const [docs] = await conn.query('SELECT * FROM documents ORDER BY id ASC');
  const [bids] = await conn.query('SELECT * FROM ks_bids ORDER BY created_at DESC');
  const [offers] = await conn.query('SELECT * FROM ks_bid_offers ORDER BY created_at DESC');
  const [chats] = await conn.query('SELECT * FROM ks_chat_messages ORDER BY created_at ASC');
  const [notifs] = await conn.query('SELECT * FROM ks_notifications ORDER BY created_at DESC LIMIT 200');
  const [txs] = await conn.query('SELECT * FROM ks_transactions ORDER BY created_at DESC');
  const [wpState] = await conn.query('SELECT * FROM ks_warranty_pool_state WHERE id = 1');
  const [claims] = await conn.query('SELECT * FROM ks_warranty_claims ORDER BY created_at DESC');
  const [certs] = await conn.query('SELECT * FROM ks_certifications ORDER BY created_at DESC');

  const offersByBid = new Map();
  for (const o of offers) {
    if (!offersByBid.has(o.bid_id)) offersByBid.set(o.bid_id, []);
    offersByBid.get(o.bid_id).push({
      offerId: o.offer_id,
      username: o.username,
      fixerName: o.fixer_name,
      jobTitle: o.job_title,
      tier: o.tier,
      amount: Number(o.amount),
      note: o.note,
      status: o.status,
      createdAt: o.created_at,
    });
  }

  const bidRequests = bids.map((b) => ({
    bidId: b.bid_id,
    u_username: b.u_username,
    customerName: b.customer_name,
    customerPhone: b.customer_phone,
    customerAddress: b.customer_address,
    latitude: b.latitude,
    longitude: b.longitude,
    privacyUnlocked: Boolean(b.privacy_unlocked),
    addressShared: Boolean(b.address_shared),
    title: b.title,
    category: b.category,
    serviceDomain: b.service_domain,
    matchedSpecialistsCount: b.matched_specialists_count,
    description: b.description,
    aiSummary: b.ai_summary,
    diyAttemptSummary: b.diy_attempt_summary,
    imageDataUrl: b.image_data_url,
    visualAnnotations: safeParseJson(b.visual_annotations_json, []),
    safetyLevel: b.safety_level,
    customerBudget: Number(b.customer_budget),
    preferredDate: b.preferred_date,
    preferredSlot: b.preferred_slot,
    status: b.status,
    assignedFixer: b.assigned_fixer,
    finalAmount: b.final_amount ? Number(b.final_amount) : null,
    workDoneAt: b.work_done_at,
    bids: offersByBid.get(b.bid_id) || [],
    createdAt: b.created_at,
  }));

  const wpRow = wpState[0] || { balance: 4850, total_contributed: 5450, total_claimed: 600 };

  return {
    users,
    serviceproviderprofile: providers,
    approvedserviceprovider: approved,
    bookings,
    admin: admins,
    documents: docs,
    diagnosisSessions: [],
    bidRequests,
    chatMessages: chats.map((c) => ({
      msgId: c.msg_id,
      bidId: c.bid_id,
      senderRole: c.sender_role,
      senderUsername: c.sender_username,
      senderName: c.sender_name,
      text: c.text,
      msgType: c.msg_type,
      lat: c.lat,
      lng: c.lng,
      createdAt: c.created_at,
    })),
    notifications: notifs.map((n) => ({
      notifId: n.notif_id,
      recipientRole: n.recipient_role,
      recipientUsername: n.recipient_username,
      bidId: n.bid_id,
      title: n.title,
      message: n.message,
      isRead: Boolean(n.is_read),
      createdAt: n.created_at,
    })),
    transactions: txs.map((t) => ({
      txId: t.tx_id,
      orderId: t.order_id,
      paymentId: t.payment_id,
      upiRef: t.upi_ref,
      paymentMethod: t.payment_method,
      bidId: t.bid_id,
      u_username: t.u_username,
      fixerUsername: t.fixer_username,
      grossAmount: Number(t.gross_amount),
      fixerPayout: Number(t.fixer_payout),
      coopOpsFee: Number(t.coop_ops_fee),
      warrantyContribution: Number(t.warranty_contribution),
      status: t.status,
      createdAt: t.created_at,
    })),
    warrantyPool: {
      balance: Number(wpRow.balance),
      totalContributed: Number(wpRow.total_contributed),
      totalClaimed: Number(wpRow.total_claimed),
      claims: claims.map((c) => ({
        claimId: c.claim_id,
        txId: c.tx_id,
        u_username: c.u_username,
        fixerUsername: c.fixer_username,
        reason: c.reason,
        amount: Number(c.amount),
        status: c.status,
        createdAt: c.created_at,
      })),
    },
    certifications: certs.map((c) => ({
      certId: c.cert_id,
      username: c.username,
      category: c.category,
      score: Number(c.score),
      tier: c.tier,
      createdAt: c.created_at,
    })),
  };
}

async function initRdsAndHydrate(localDbModule) {
  const activePool = await createRdsPoolIfConfigured();
  if (!activePool) return { connected: false };

  try {
    const conn = await activePool.getConnection();
    try {
      for (const ddl of SCHEMA_STATEMENTS) {
        await conn.query(ddl);
      }
      const seedData = localDbModule.createSeedData();
      await seedIfEmpty(conn, seedData);
      const snapshot = await hydrateFromRds(conn);
      localDbModule.setLiveStoreSnapshot(snapshot);
      localDbModule.setStoreSyncHook((latestStore) => {
        syncQueue = syncQueue
          .then(() => persistCoopSnapshot(activePool, latestStore))
          .catch((err) => console.warn('[KaamSetu RDS Sync] warning:', err.message));
      });
      rdsConnected = true;
      console.log(`[KaamSetu RDS] Connected to MySQL (${process.env.DB_HOST}/${process.env.DB_NAME || 'kaamsetu'}) with ${snapshot.bidRequests.length} bids hydrated.`);
      return { connected: true };
    } finally {
      conn.release();
    }
  } catch (err) {
    console.warn('[KaamSetu RDS] Init failed:', err.message);
    return { connected: false, error: err.message };
  }
}

function isRdsConnected() {
  return rdsConnected;
}

function getRdsPool() {
  return pool;
}

async function syncCoreFromRds(localDbModule) {
  if (!pool || !rdsConnected) return;
  try {
    const [users] = await pool.query('SELECT * FROM users ORDER BY ID ASC');
    const [providers] = await pool.query('SELECT * FROM serviceproviderprofile ORDER BY ID ASC');
    const [approved] = await pool.query('SELECT * FROM approvedserviceprovider ORDER BY ID ASC');
    const [bookings] = await pool.query('SELECT * FROM bookings ORDER BY booking_id ASC');
    const current = localDbModule.loadStore();
    localDbModule.setLiveStoreSnapshot({
      ...current,
      users,
      serviceproviderprofile: providers,
      approvedserviceprovider: approved,
      bookings,
    });
  } catch (err) {
    console.warn('[KaamSetu RDS] core refresh skipped:', err.message);
  }
}

module.exports = {
  initRdsAndHydrate,
  isRdsConnected,
  getRdsPool,
  syncCoreFromRds,
};

const crypto = require('crypto');
const { loadStore, mutateStore } = require('./localDb');
const { diagnoseIssue, fetchIfixitGuideById } = require('./aiService');
const { synthesizeSpeech } = require('./voiceService');
const { handleAgentChat, handleDiyTurn, verifyStepWithPhoto } = require('./agent/conversationAgent');
const rag = require('./knowledge/retrievalRepo');

const MIN_BID_FLOOR_INR = 60;
const FIXER_SHARE_PCT = 0.92;
const COOP_OPS_PCT = 0.05;
const WARRANTY_POOL_PCT = 0.03;

function sanitizeBidForViewer(bid, viewerFixerUsername) {
  if (!bid) return bid;
  const copy = { ...bid };
  const isAssignedToViewer = viewerFixerUsername && copy.assignedFixer === viewerFixerUsername;
  if (viewerFixerUsername && (!copy.privacyUnlocked || !isAssignedToViewer)) {
    copy.customerPhone = null;
    copy.customerAddress = null;
  }
  return copy;
}

function fixerMatchesJobDomain(fixer, job) {
  if (!fixer || !fixer.JobTitle) return true;
  const title = String(fixer.JobTitle || '').toLowerCase();
  const hay = `${job.serviceDomain || ''} ${job.category || ''} ${job.title || ''}`.toLowerCase();
  if (title.includes('general') || title.includes('handyman')) return true;
  if (title.includes('plumb') && /(plumb|sink|pipe|tap|drain|toilet|gas|water)/.test(hay)) return true;
  if (title.includes('electr') && /(electr|switchboard|wire|mcb|fan|inverter|pump)/.test(hay)) return true;
  if ((title.includes('ac') || title.includes('applianc') || title.includes('hvac')) && /(applianc|ac|fridge|refriger|wash|microwave|cool)/.test(hay)) return true;
  if ((title.includes('mobile') || title.includes('electron') || title.includes('tech') || title.includes('computer')) && /(mobile|phone|iqoo|vivo|iphone|laptop|computer|camera|console|electron|screen|battery|wifi)/.test(hay)) return true;
  if (title.includes('carpent') && /(carpent|wood|door|hinge|furniture)/.test(hay)) return true;
  return title.split(/\s+/).some((w) => w.length >= 4 && hay.includes(w));
}

function createNotificationRecord(store, { recipientRole, recipientUsername, bidId, title, message }) {
  if (!store.notifications) store.notifications = [];
  const notif = {
    notifId: `NTF-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    recipientRole: recipientRole || 'fixer',
    recipientUsername: recipientUsername || 'all',
    bidId: bidId || null,
    title: title || 'KaamSetu Alert',
    message: message || '',
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  store.notifications.unshift(notif);
  store.notifications = store.notifications.slice(0, 250);
  return notif;
}

function buildFixerBrief(job) {
  if (!job) return null;
  const addressInfo = job.privacyUnlocked
    ? `${job.customerAddress || 'Unlocked - waiting for customer to send location'}${job.latitude && job.longitude ? ` (GPS: ${Number(job.latitude).toFixed(4)}, ${Number(job.longitude).toFixed(4)})` : ''} | Phone: ${job.customerPhone || 'On file'}`
    : 'Hidden by Privacy-Safe Dispatch until customer accepts your offer';

  const tableRows = [
    { field: 'Ticket ID', detail: job.bidId },
    { field: 'Customer', detail: job.customerName || job.u_username },
    { field: 'Service Domain', detail: `${job.category || 'General Service'} (${job.serviceDomain || 'general'})` },
    { field: 'Issue / Device', detail: job.title },
    { field: 'Symptoms & Details', detail: job.description || job.aiSummary || job.title },
    { field: 'AI Diagnosis Summary', detail: job.aiSummary || 'No extra AI note' },
    { field: 'DIY Steps Tried', detail: job.diyAttemptSummary || 'No prior DIY steps logged' },
    { field: 'Safety Level', detail: String(job.safetyLevel || 'caution').toUpperCase() },
    { field: 'Proposed Floor Budget', detail: `Rs ${job.customerBudget}` },
    { field: 'Preferred Schedule', detail: `${job.preferredDate || 'Flexible'} at ${job.preferredSlot || '11:00'}` },
    { field: 'Status', detail: String(job.status || 'open').replace(/_/g, ' ').toUpperCase() },
    { field: 'Location & Contact', detail: addressInfo },
  ];

  const voiceParts = [
    `KaamSetu job brief for ticket ${job.bidId}.`,
    `Category is ${job.category || 'general repair'}.`,
    `Reported problem: ${job.title}.`,
    job.aiSummary ? `AI summary: ${job.aiSummary}.` : '',
    job.diyAttemptSummary ? `What the customer already tried: ${job.diyAttemptSummary}.` : 'Customer has not logged prior repair steps.',
    `Safety rating is ${job.safetyLevel || 'caution'}.`,
    `Customer floor budget is ${job.customerBudget} rupees for ${job.preferredDate || 'upcoming slot'} at ${job.preferredSlot || '11 AM'}.`,
    job.privacyUnlocked
      ? (job.customerAddress ? `Customer address is ${job.customerAddress}.` : 'Customer offer accepted. Waiting for address message.')
      : 'Customer phone and address remain hidden until they accept your offer.',
  ].filter(Boolean);

  return {
    bidId: job.bidId,
    tableRows,
    voiceScript: voiceParts.join(' '),
  };
}

/**
 * Compute transparent worker-first cooperative payment breakdown.
 */
function calculateCooperativeSplit(grossAmount) {
  const gross = Math.max(MIN_BID_FLOOR_INR, Math.round(Number(grossAmount) || 0));
  const warrantyContribution = Math.max(1, Math.round(gross * WARRANTY_POOL_PCT));
  const coopOpsFee = Math.max(1, Math.round(gross * COOP_OPS_PCT));
  const fixerPayout = gross - warrantyContribution - coopOpsFee;
  return {
    grossAmount: gross,
    fixerPayout,
    coopOpsFee,
    warrantyContribution,
  };
}

/**
 * Register SIH26089 Cooperative AI, Reverse-Bid, Razorpay Ledger, Warranty Pool,
 * Skill Certification, and Live Admin Analytics routes.
 */
function registerCoopRoutes(app, io) {
  // 1. AI Visual + Voice + Safety-Risk Gate + iFixit Guide Diagnosis
  app.post('/api/ai/diagnose', async (req, res) => {
    try {
      const { u_username, description, imageBase64, language } = req.body || {};
      if (!description || !String(description).trim()) {
        return res.status(400).json({ error: 'Please describe your issue or use voice input.' });
      }

      const diagnosis = await diagnoseIssue({
        description: String(description).trim(),
        imageBase64: imageBase64 || null,
        language: language || 'en',
      });

      const sessionRecord = {
        sessionId: `AI-${Date.now()}`,
        u_username: u_username || 'guest',
        description: String(description).trim(),
        hasImage: Boolean(imageBase64),
        category: diagnosis.category,
        riskLevel: diagnosis.riskLevel,
        canDiy: diagnosis.canDiy,
        engine: diagnosis.engine,
        createdAt: new Date().toISOString(),
      };

      mutateStore((store) => {
        store.diagnosisSessions.unshift(sessionRecord);
        store.diagnosisSessions = store.diagnosisSessions.slice(0, 50);
      });

      return res.status(200).json({ ...diagnosis, sessionId: sessionRecord.sessionId });
    } catch (err) {
      console.error('AI diagnose error:', err);
      return res.status(500).json({ error: 'Diagnosis failed' });
    }
  });

  // 1A-2. Multi-Turn Tool-Calling RAG Agent Chat
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { sessionId, u_username, message, language, imageBase64, skipClarification } = req.body || {};
      const reply = await handleAgentChat({
        sessionId,
        message,
        language: language || 'en',
        imageBase64: imageBase64 || null,
        skipClarification: Boolean(skipClarification),
      });
      if (reply.error === 'EMPTY_INPUT') {
        return res.status(400).json({ error: 'Please describe your issue, speak, or snap a photo.' });
      }

      mutateStore((store) => {
        store.diagnosisSessions.unshift({
          sessionId: reply.sessionId,
          u_username: u_username || 'guest',
          description: String(message || '[Photo]').slice(0, 140),
          hasImage: Boolean(imageBase64),
          category: reply.category,
          riskLevel: reply.riskLevel,
          canDiy: reply.canDiy,
          mode: reply.mode,
          toolsUsed: reply.toolsUsed,
          createdAt: new Date().toISOString(),
        });
        store.diagnosisSessions = store.diagnosisSessions.slice(0, 60);
      });

      return res.status(200).json(reply);
    } catch (err) {
      console.error('AI chat error:', err);
      return res.status(500).json({ error: 'Conversational agent failed' });
    }
  });

  // 1A-3. Live Camera Step Verification & DIY Attempt Log
  app.post('/api/ai/verify-step', async (req, res) => {
    try {
      const result = await verifyStepWithPhoto(req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      console.error('Verify step error:', err);
      return res.status(500).json({ error: 'Step verification failed' });
    }
  });

  // 1A-3B. Conversational Yes/No/Question DIY Turn Handler
  app.post('/api/ai/diy-turn', async (req, res) => {
    try {
      const result = await handleDiyTurn(req.body || {});
      return res.status(200).json(result);
    } catch (err) {
      console.error('DIY turn error:', err);
      return res.status(500).json({ error: 'DIY turn failed' });
    }
  });

  // 1A-4. Offline RAG Knowledge Search & Index Stats
  app.get('/api/rag/search', (req, res) => {
    const { q = '', domain = null } = req.query;
    const stats = rag.getKnowledgeStats();
    const devices = q ? rag.searchDevices(q, 5) : [];
    const guides = q ? rag.searchGuides(q, domain || null, 6) : [];
    return res.status(200).json({ stats, devices, guides });
  });

  app.get('/api/rag/stats', (req, res) => {
    return res.status(200).json(rag.getKnowledgeStats());
  });

  // 1B. Neural Voice TTS (Warm Indian English, Hindi, and Telugu voices)
  app.post('/api/voice/speak', async (req, res) => {
    try {
      const { text, language, persona, segments } = req.body || {};
      const audio = await synthesizeSpeech({ text, language, persona, segments });
      if (!audio || audio.length === 0) {
        return res.status(400).json({ error: 'No audio generated' });
      }
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(audio);
    } catch (err) {
      console.error('Voice synthesis error:', err.message);
      return res.status(500).json({ error: 'Voice synthesis unavailable' });
    }
  });

  // 2. Fetch specific iFixit guide in-app (for related guides)
  app.get('/api/ifixit/guide/:guideId', async (req, res) => {
    try {
      const guide = await fetchIfixitGuideById(req.params.guideId);
      return res.status(200).json(guide);
    } catch (err) {
      return res.status(404).json({ error: err.message });
    }
  });

  // 3. Reverse-Bidding Marketplace Routes (Customer sets floor >= ₹60; Fixers accept/counter)
  app.get('/api/bids', (req, res) => {
    const { u_username, fixerUsername, category } = req.query;
    const store = loadStore();
    let bids = [...(store.bidRequests || [])];

    if (u_username) {
      bids = bids.filter((b) => b.u_username === u_username);
    }
    if (category && category !== 'all') {
      bids = bids.filter((b) => (b.category || '').toLowerCase().includes(category.toLowerCase()));
    }
    if (fixerUsername) {
      const fixer = (store.serviceproviderprofile || []).find((p) => p.username === fixerUsername);
      bids = bids.filter(
        (b) => b.assignedFixer === fixerUsername || b.status === 'open' || b.status === 'countered'
      );
      bids.sort((a, b) => {
        const aAssigned = a.assignedFixer === fixerUsername ? 0 : 1;
        const bAssigned = b.assignedFixer === fixerUsername ? 0 : 1;
        if (aAssigned !== bAssigned) return aAssigned - bAssigned;
        const aMatch = fixerMatchesJobDomain(fixer, a) ? 0 : 1;
        const bMatch = fixerMatchesJobDomain(fixer, b) ? 0 : 1;
        return aMatch - bMatch;
      });
      bids = bids.map((b) => sanitizeBidForViewer(b, fixerUsername));
    }

    return res.status(200).json(bids);
  });

  app.post('/api/bids', (req, res) => {
    const {
      u_username,
      title,
      category,
      serviceDomain,
      description,
      aiSummary,
      diyAttemptSummary,
      imageDataUrl,
      visualAnnotations,
      safetyLevel,
      customerBudget,
      preferredDate,
      preferredSlot,
    } = req.body || {};

    if (!u_username || !title) {
      return res.status(400).json({ error: 'Customer username and issue title are required.' });
    }

    const numericBudget = Number(customerBudget);
    if (!Number.isFinite(numericBudget) || numericBudget < MIN_BID_FLOOR_INR) {
      return res.status(400).json({
        error: `Cooperative fair-wage floor is ₹${MIN_BID_FLOOR_INR}. Please set a budget of ₹${MIN_BID_FLOOR_INR} or higher.`,
      });
    }

    const out = mutateStore((store) => {
      const user = (store.users || []).find((u) => u.u_username === u_username);
      const inferredDom =
        serviceDomain ||
        (String(category || '').toLowerCase().includes('plumb')
          ? 'plumbing'
          : String(category || '').toLowerCase().includes('electr')
          ? 'electrical'
          : 'electronics');
      const matcher = rag.findMatchingFixers(store.serviceproviderprofile || [], inferredDom);

      const bidRecord = {
        bidId: `BID-${1000 + (store.bidRequests || []).length + 1}`,
        u_username,
        customerName: user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || u_username : u_username,
        customerPhone: (user && user.mobileNumber) || 'On file (hidden until accepted)',
        customerAddress: null,
        latitude: null,
        longitude: null,
        privacyUnlocked: false,
        addressShared: false,
        title,
        category: category || 'General Service',
        serviceDomain: inferredDom,
        matchedSpecialistsCount: matcher.directSpecialistCount,
        description: description || title,
        aiSummary: aiSummary || description || title,
        diyAttemptSummary: diyAttemptSummary || '',
        imageDataUrl: imageDataUrl || null,
        visualAnnotations: Array.isArray(visualAnnotations) ? visualAnnotations : [],
        safetyLevel: safetyLevel || 'caution',
        customerBudget: Math.round(numericBudget),
        preferredDate: preferredDate || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
        preferredSlot: preferredSlot || '11:00',
        status: 'open',
        assignedFixer: null,
        finalAmount: null,
        workDoneAt: null,
        bids: [],
        createdAt: new Date().toISOString(),
      };

      store.bidRequests.unshift(bidRecord);

      const allFixers = store.serviceproviderprofile || [];
      const createdNotifs = allFixers.map((fixer) => {
        const isMatch = fixerMatchesJobDomain(fixer, bidRecord);
        return createNotificationRecord(store, {
          recipientRole: 'fixer',
          recipientUsername: fixer.username,
          bidId: bidRecord.bidId,
          title: isMatch ? `New Matching ${bidRecord.category} Request` : `New ${bidRecord.category} Request`,
          message: `${bidRecord.title} | Floor Rs ${bidRecord.customerBudget} | ${bidRecord.preferredDate} ${bidRecord.preferredSlot}`,
        });
      });

      return { bidRecord, createdNotifs };
    });

    if (io) {
      io.emit('bid:new', sanitizeBidForViewer(out.bidRecord, '__public__'));
      out.createdNotifs.forEach((n) => io.emit('notification:new', n));
    }
    return res.status(201).json(out.bidRecord);
  });

  app.get('/api/ai/fixer-brief/:bidId', (req, res) => {
    const { bidId } = req.params;
    const { fixerUsername } = req.query;
    const store = loadStore();
    const job = (store.bidRequests || []).find((b) => b.bidId === bidId);
    if (!job) return res.status(404).json({ error: 'Bid request not found' });
    const sanitized = fixerUsername ? sanitizeBidForViewer(job, fixerUsername) : job;
    return res.status(200).json({
      bid: sanitized,
      ...buildFixerBrief(sanitized),
    });
  });

  app.get('/api/notifications', (req, res) => {
    const { role, username } = req.query;
    const store = loadStore();
    let list = [...(store.notifications || [])];
    if (role) list = list.filter((n) => n.recipientRole === role);
    if (username) list = list.filter((n) => n.recipientUsername === username || n.recipientUsername === 'all');
    const unreadCount = list.filter((n) => !n.isRead).length;
    return res.status(200).json({ notifications: list.slice(0, 60), unreadCount });
  });

  app.put('/api/notifications/read', (req, res) => {
    const { notifId, role, username } = req.body || {};
    const updated = mutateStore((store) => {
      (store.notifications || []).forEach((n) => {
        if (notifId && n.notifId === notifId) {
          n.isRead = true;
        } else if (!notifId && (!role || n.recipientRole === role) && (!username || n.recipientUsername === username)) {
          n.isRead = true;
        }
      });
      return true;
    });
    return res.status(200).json({ ok: updated });
  });

  app.post('/api/bids/:bidId/offer', (req, res) => {
    const { bidId } = req.params;
    const { username, amount, note } = req.body || {};
    const numericOffer = Number(amount);

    if (!username || !Number.isFinite(numericOffer) || numericOffer < MIN_BID_FLOOR_INR) {
      return res.status(400).json({ error: `Valid fixer username and amount >= ₹${MIN_BID_FLOOR_INR} required.` });
    }

    let result = null;
    try {
      result = mutateStore((store) => {
        const job = (store.bidRequests || []).find((b) => b.bidId === bidId);
        if (!job) throw new Error('NOT_FOUND');
        if (job.status === 'paid') throw new Error('ALREADY_PAID');

        const fixer = (store.serviceproviderprofile || []).find((p) => p.username === username);
        const offer = {
          offerId: `OFF-${Date.now()}`,
          username,
          fixerName: fixer ? `${fixer.firstName || ''} ${fixer.lastName || ''}`.trim() || username : username,
          jobTitle: (fixer && fixer.JobTitle) || 'Service Provider',
          tier: (fixer && fixer.certificationTier) || 'Verified Tier 1',
          amount: Math.round(numericOffer),
          note: note || `Ready to assist at ₹${Math.round(numericOffer)}`,
          status: 'active',
          createdAt: new Date().toISOString(),
        };

        job.bids = (job.bids || []).filter((o) => o.username !== username);
        job.bids.unshift(offer);
        job.status = 'countered';

        const notif = createNotificationRecord(store, {
          recipientRole: 'customer',
          recipientUsername: job.u_username,
          bidId: job.bidId,
          title: 'New Fixer Offer Received',
          message: `${offer.fixerName} offered Rs ${offer.amount} for ${job.title}`,
        });

        return { job, notif };
      });
    } catch (err) {
      if (err.message === 'NOT_FOUND') return res.status(404).json({ error: 'Bid request not found' });
      if (err.message === 'ALREADY_PAID') return res.status(400).json({ error: 'Job already settled' });
      return res.status(500).json({ error: err.message });
    }

    if (io) {
      io.emit('bid:updated', result.job);
      io.emit('notification:new', result.notif);
    }
    return res.status(200).json(result.job);
  });

  app.post('/api/bids/:bidId/select', (req, res) => {
    const { bidId } = req.params;
    const { offerId } = req.body || {};

    let result = null;
    try {
      result = mutateStore((store) => {
        const job = (store.bidRequests || []).find((b) => b.bidId === bidId);
        if (!job) throw new Error('NOT_FOUND');

        const chosen = (job.bids || []).find((o) => o.offerId === offerId);
        if (!chosen) throw new Error('OFFER_NOT_FOUND');

        job.bids.forEach((o) => {
          o.status = o.offerId === offerId ? 'accepted' : 'declined';
        });
        job.status = 'accepted';
        job.assignedFixer = chosen.username;
        job.finalAmount = chosen.amount;
        job.privacyUnlocked = true;

        const user = (store.users || []).find((u) => u.u_username === job.u_username);
        const phone = (user && user.mobileNumber) || job.customerPhone || 'Not provided';
        job.customerPhone = phone;
        const nextBookingId =
          (store.bookings || []).reduce((max, b) => Math.max(max, Number(b.booking_id) || 0), 0) + 1;

        store.bookings.push({
          booking_id: nextBookingId,
          u_username: job.u_username,
          username: chosen.username,
          booking_date: job.preferredDate,
          booking_time: job.preferredSlot,
          message: `[Bid ${job.bidId} | Rs ${chosen.amount}] ${job.title}`,
          contactnumber: phone,
          contactnumer: phone,
        });

        if (!store.chatMessages) store.chatMessages = [];
        const sysMsg = {
          msgId: `MSG-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          bidId: job.bidId,
          senderRole: 'system',
          senderUsername: 'kaamsetu_ai',
          senderName: 'KaamSetu',
          text: `Customer appointed ${chosen.fixerName} for ${job.title} at Rs ${chosen.amount}. Chat and location sharing are now open.`,
          msgType: 'system',
          lat: null,
          lng: null,
          createdAt: new Date().toISOString(),
        };
        store.chatMessages.push(sysMsg);

        const notif = createNotificationRecord(store, {
          recipientRole: 'fixer',
          recipientUsername: chosen.username,
          bidId: job.bidId,
          title: 'Customer Accepted Your Offer',
          message: `${job.customerName || job.u_username} appointed you for "${job.title}" at Rs ${chosen.amount}. Open chat and location details now.`,
        });

        return { job, sysMsg, notif };
      });
    } catch (err) {
      if (err.message === 'NOT_FOUND') return res.status(404).json({ error: 'Bid request not found' });
      if (err.message === 'OFFER_NOT_FOUND') return res.status(404).json({ error: 'Offer not found' });
      return res.status(500).json({ error: err.message });
    }

    if (io) {
      io.emit('bid:accepted', result.job);
      io.emit('bid:chat_message', result.sysMsg);
      io.emit('notification:new', result.notif);
    }
    return res.status(200).json(result.job);
  });

  // 3B. Post-Acceptance In-Chat Address + GPS Drop
  app.post('/api/bids/:bidId/address', (req, res) => {
    const { bidId } = req.params;
    const { address, landmark, phone, latitude, longitude } = req.body || {};
    if (!address || !String(address).trim()) {
      return res.status(400).json({ error: 'Address is required to share with your assigned fixer.' });
    }
    let result = null;
    try {
      result = mutateStore((store) => {
        const job = (store.bidRequests || []).find((b) => b.bidId === bidId);
        if (!job) throw new Error('NOT_FOUND');
        if (!job.assignedFixer && !job.privacyUnlocked) throw new Error('NOT_ACCEPTED');

        const formattedAddr = landmark
          ? `${String(address).trim()} (${String(landmark).trim()})`
          : String(address).trim();
        job.customerAddress = formattedAddr;
        if (phone && String(phone).trim()) {
          job.customerPhone = String(phone).trim();
        }
        const latNum = Number(latitude);
        const lngNum = Number(longitude);
        if (Number.isFinite(latNum) && Number.isFinite(lngNum)) {
          job.latitude = latNum;
          job.longitude = lngNum;
        }
        job.addressShared = true;
        job.privacyUnlocked = true;

        if (!store.chatMessages) store.chatMessages = [];
        const locMsg = {
          msgId: `MSG-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          bidId: job.bidId,
          senderRole: 'customer',
          senderUsername: job.u_username,
          senderName: job.customerName || job.u_username,
          text: `Shared Location: ${formattedAddr} | Phone: ${job.customerPhone}`,
          msgType: 'location',
          lat: job.latitude ?? null,
          lng: job.longitude ?? null,
          createdAt: new Date().toISOString(),
        };
        store.chatMessages.push(locMsg);

        const notif = job.assignedFixer
          ? createNotificationRecord(store, {
              recipientRole: 'fixer',
              recipientUsername: job.assignedFixer,
              bidId: job.bidId,
              title: 'Customer Shared Location',
              message: `${job.customerName || job.u_username} shared address: ${formattedAddr}`,
            })
          : null;

        return { job, locMsg, notif };
      });
    } catch (err) {
      if (err.message === 'NOT_FOUND') return res.status(404).json({ error: 'Bid request not found' });
      if (err.message === 'NOT_ACCEPTED') return res.status(403).json({ error: 'Address can only be shared after a fixer accepts the job.' });
      return res.status(500).json({ error: err.message });
    }
    if (io) {
      io.emit('bid:address_shared', result.job);
      io.emit('bid:chat_message', result.locMsg);
      if (result.notif) io.emit('notification:new', result.notif);
    }
    return res.status(200).json(result.job);
  });

  // 3C. Real-Time Two-Way Customer <-> Fixer Chat
  app.get('/api/bids/:bidId/messages', (req, res) => {
    const { bidId } = req.params;
    const store = loadStore();
    const job = (store.bidRequests || []).find((b) => b.bidId === bidId);
    if (!job) return res.status(404).json({ error: 'Bid request not found' });
    const messages = (store.chatMessages || []).filter((m) => m.bidId === bidId);
    return res.status(200).json({ bidId, messages });
  });

  app.post('/api/bids/:bidId/messages', (req, res) => {
    const { bidId } = req.params;
    const { senderRole, senderUsername, senderName, text, msgType, lat, lng } = req.body || {};
    if (!text || !String(text).trim()) {
      return res.status(400).json({ error: 'Message text is required.' });
    }

    let result = null;
    try {
      result = mutateStore((store) => {
        const job = (store.bidRequests || []).find((b) => b.bidId === bidId);
        if (!job) throw new Error('NOT_FOUND');
        if (!job.assignedFixer && !job.privacyUnlocked) throw new Error('CHAT_LOCKED');

        if (!store.chatMessages) store.chatMessages = [];
        const role = senderRole === 'fixer' ? 'fixer' : 'customer';
        const msg = {
          msgId: `MSG-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          bidId,
          senderRole: role,
          senderUsername: senderUsername || (role === 'fixer' ? job.assignedFixer : job.u_username),
          senderName: senderName || senderUsername || role,
          text: String(text).trim(),
          msgType: msgType || 'text',
          lat: Number.isFinite(Number(lat)) ? Number(lat) : null,
          lng: Number.isFinite(Number(lng)) ? Number(lng) : null,
          createdAt: new Date().toISOString(),
        };
        store.chatMessages.push(msg);

        const targetRole = role === 'fixer' ? 'customer' : 'fixer';
        const targetUser = role === 'fixer' ? job.u_username : job.assignedFixer;
        const notif = targetUser
          ? createNotificationRecord(store, {
              recipientRole: targetRole,
              recipientUsername: targetUser,
              bidId,
              title: `New message from ${msg.senderName}`,
              message: msg.text.slice(0, 120),
            })
          : null;

        return { msg, notif };
      });
    } catch (err) {
      if (err.message === 'NOT_FOUND') return res.status(404).json({ error: 'Bid request not found' });
      if (err.message === 'CHAT_LOCKED') return res.status(403).json({ error: 'Chat unlocks after a fixer offer is accepted.' });
      return res.status(500).json({ error: err.message });
    }

    if (io) {
      io.emit('bid:chat_message', result.msg);
      if (result.notif) io.emit('notification:new', result.notif);
    }
    return res.status(201).json(result.msg);
  });

  // 3D. Fixer Marks Work Done -> Triggers Customer Dashboard QR Payment
  app.post('/api/bids/:bidId/complete', (req, res) => {
    const { bidId } = req.params;
    const { fixerUsername, completionNote } = req.body || {};

    let result = null;
    try {
      result = mutateStore((store) => {
        const job = (store.bidRequests || []).find((b) => b.bidId === bidId);
        if (!job) throw new Error('NOT_FOUND');
        if (!job.assignedFixer && !fixerUsername) throw new Error('NOT_ASSIGNED');

        if (!job.assignedFixer && fixerUsername) job.assignedFixer = fixerUsername;
        if (!job.finalAmount) job.finalAmount = job.customerBudget;
        job.status = 'work_done';
        job.workDoneAt = new Date().toISOString();

        if (!store.chatMessages) store.chatMessages = [];
        const doneMsg = {
          msgId: `MSG-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          bidId: job.bidId,
          senderRole: 'system',
          senderUsername: job.assignedFixer || 'fixer',
          senderName: 'KaamSetu',
          text: `${completionNote ? String(completionNote).trim() + ' | ' : ''}Work marked completed. Scan UPI QR in your Customer Dashboard or Appointments to pay Rs ${job.finalAmount}.`,
          msgType: 'system',
          lat: null,
          lng: null,
          createdAt: new Date().toISOString(),
        };
        store.chatMessages.push(doneMsg);

        const notif = createNotificationRecord(store, {
          recipientRole: 'customer',
          recipientUsername: job.u_username,
          bidId: job.bidId,
          title: 'Work Completed - Scan QR & Pay',
          message: `${job.assignedFixer} completed "${job.title}". Amount due: Rs ${job.finalAmount}. Open Appointments / Bids to scan UPI QR and settle.`,
        });

        return { job, doneMsg, notif };
      });
    } catch (err) {
      if (err.message === 'NOT_FOUND') return res.status(404).json({ error: 'Bid request not found' });
      if (err.message === 'NOT_ASSIGNED') return res.status(400).json({ error: 'No assigned fixer on this job' });
      return res.status(500).json({ error: err.message });
    }

    if (io) {
      io.emit('job:completed', result.job);
      io.emit('bid:updated', result.job);
      io.emit('bid:chat_message', result.doneMsg);
      io.emit('notification:new', result.notif);
    }
    return res.status(200).json(result.job);
  });

  // 4. Razorpay Escrow Order + Scannable UPI QR + Cooperative Ledger Split + Warranty Pool
  app.post('/api/payments/create-order', async (req, res) => {
    try {
      const { bidId, amount, u_username, fixerUsername } = req.body || {};
      const split = calculateCooperativeSplit(amount);
      const rzpKey = process.env.RAZORPAY_KEY_ID;
      const rzpSecret = process.env.RAZORPAY_KEY_SECRET;
      const upiVpa = process.env.KAAMSETU_UPI_VPA || 'kaamsetu.coop@okaxis';

      const buildUpiUri = (orderId) =>
        `upi://pay?pa=${encodeURIComponent(upiVpa)}&pn=${encodeURIComponent('KaamSetu Cooperative')}&tr=${encodeURIComponent(orderId)}&tn=${encodeURIComponent(`KaamSetu ${bidId || 'Repair'}`)}&am=${split.grossAmount}&cu=INR`;

      if (rzpKey && rzpSecret) {
        try {
          const auth = Buffer.from(`${rzpKey}:${rzpSecret}`).toString('base64');
          const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: split.grossAmount * 100,
              currency: 'INR',
              receipt: bidId || `rcpt_${Date.now()}`,
              notes: { u_username, fixerUsername, cooperative: 'KaamSetu' },
            }),
            signal: AbortSignal.timeout(4500),
          });
          if (rzpRes.ok) {
            const order = await rzpRes.json();
            return res.status(200).json({
              mode: 'razorpay_live_key',
              keyId: rzpKey,
              orderId: order.id,
              amountPaise: order.amount,
              currency: order.currency,
              upiVpa,
              upiUri: buildUpiUri(order.id),
              split,
            });
          }
        } catch (rzpErr) {
          console.warn('Razorpay live order fallback to sandbox QR:', rzpErr.message);
        }
      }

      const fallbackOrderId = `order_${crypto.randomBytes(6).toString('hex')}`;
      return res.status(200).json({
        mode: 'razorpay_sandbox_demo',
        keyId: rzpKey || 'rzp_test_kaamsetu_coop',
        orderId: fallbackOrderId,
        amountPaise: split.grossAmount * 100,
        currency: 'INR',
        upiVpa,
        upiUri: buildUpiUri(fallbackOrderId),
        split,
      });
    } catch (err) {
      return res.status(500).json({ error: 'Failed to initialize payment order' });
    }
  });

  app.post('/api/payments/verify', (req, res) => {
    const { bidId, orderId, paymentId, upiRef, paymentMethod, signature, u_username, fixerUsername, amount } = req.body || {};
    const split = calculateCooperativeSplit(amount);

    if (process.env.RAZORPAY_KEY_SECRET && signature && orderId && paymentId) {
      const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');
      if (expected !== signature) {
        return res.status(400).json({ error: 'Invalid Razorpay signature' });
      }
    }

    const result = mutateStore((store) => {
      const tx = {
        txId: `TXN-${1000 + (store.transactions || []).length + 1}`,
        orderId: orderId || `order_${Date.now()}`,
        paymentId: paymentId || `pay_${crypto.randomBytes(5).toString('hex')}`,
        upiRef: upiRef || `UPI${Date.now().toString().slice(-8)}`,
        paymentMethod: paymentMethod || 'upi_qr',
        bidId: bidId || null,
        u_username: u_username || 'demo_user',
        fixerUsername: fixerUsername || 'demo_fixer',
        ...split,
        status: 'settled',
        createdAt: new Date().toISOString(),
      };
      store.transactions.unshift(tx);

      store.warrantyPool.balance = (store.warrantyPool.balance || 0) + split.warrantyContribution;
      store.warrantyPool.totalContributed =
        (store.warrantyPool.totalContributed || 0) + split.warrantyContribution;

      let updatedJob = null;
      if (bidId) {
        const job = (store.bidRequests || []).find((b) => b.bidId === bidId);
        if (job) {
          job.status = 'paid';
          job.finalAmount = split.grossAmount;
          updatedJob = job;
        }
      }

      const fixer = (store.serviceproviderprofile || []).find((p) => p.username === tx.fixerUsername);
      if (fixer) {
        fixer.completedJobs = (fixer.completedJobs || 0) + 1;
      }

      const notif = createNotificationRecord(store, {
        recipientRole: 'fixer',
        recipientUsername: tx.fixerUsername,
        bidId: bidId || null,
        title: 'Payment Settled (92% Fixer Share)',
        message: `Customer ${tx.u_username} paid Rs ${tx.grossAmount} (${tx.paymentMethod.toUpperCase()}). Your Rs ${tx.fixerPayout} payout is settled.`,
      });

      return { tx, warrantyPool: store.warrantyPool, updatedJob, notif };
    });

    if (io) {
      io.emit('payment:settled', { tx: result.tx, warrantyPool: result.warrantyPool });
      if (result.updatedJob) io.emit('bid:updated', result.updatedJob);
      io.emit('notification:new', result.notif);
    }
    return res.status(200).json({ tx: result.tx, warrantyPool: result.warrantyPool });
  });

  app.get('/api/coop/ledger', (req, res) => {
    const { u_username, fixerUsername } = req.query;
    const store = loadStore();
    let transactions = [...(store.transactions || [])];

    if (u_username) transactions = transactions.filter((t) => t.u_username === u_username);
    if (fixerUsername) transactions = transactions.filter((t) => t.fixerUsername === fixerUsername);

    const fixerEarnings = transactions.reduce((sum, t) => sum + (Number(t.fixerPayout) || 0), 0);
    return res.status(200).json({
      transactions,
      fixerEarnings,
      warrantyPool: store.warrantyPool,
    });
  });

  // 5. Community-Funded Warranty Claims
  app.post('/api/warranty/claim', (req, res) => {
    const { txId, u_username, fixerUsername, reason, amount } = req.body || {};
    const claimAmt = Math.max(50, Math.min(2000, Math.round(Number(amount) || 150)));
    if (!u_username || !reason) {
      return res.status(400).json({ error: 'Username and issue description are required for warranty claims.' });
    }

    const claim = mutateStore((store) => {
      const entry = {
        claimId: `CLM-${300 + (store.warrantyPool.claims || []).length + 1}`,
        txId: txId || 'Direct Claim',
        u_username,
        fixerUsername: fixerUsername || 'Assigned Fixer',
        reason,
        amount: claimAmt,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      store.warrantyPool.claims.unshift(entry);
      return entry;
    });

    if (io) io.emit('warranty:updated', claim);
    return res.status(201).json(claim);
  });

  app.put('/api/warranty/claim/:claimId', (req, res) => {
    const { claimId } = req.params;
    const { status } = req.body || {};
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved or rejected.' });
    }

    let updatedPool = null;
    try {
      updatedPool = mutateStore((store) => {
        const claim = (store.warrantyPool.claims || []).find((c) => c.claimId === claimId);
        if (!claim) throw new Error('NOT_FOUND');
        if (claim.status !== 'pending') throw new Error('ALREADY_RESOLVED');

        claim.status = status;
        if (status === 'approved') {
          const payout = Math.min(claim.amount, store.warrantyPool.balance);
          store.warrantyPool.balance -= payout;
          store.warrantyPool.totalClaimed += payout;
        }
        return store.warrantyPool;
      });
    } catch (err) {
      if (err.message === 'NOT_FOUND') return res.status(404).json({ error: 'Claim not found' });
      return res.status(400).json({ error: err.message });
    }

    if (io) io.emit('warranty:updated', updatedPool);
    return res.status(200).json(updatedPool);
  });

  // 6. AI-Verified Skill Certification & Tiering
  app.post('/api/certification/submit', (req, res) => {
    const { username, category, practicalNotes, quizAnswers } = req.body || {};
    if (!username) return res.status(400).json({ error: 'Fixer username required.' });

    const correctKey = { q1: 'off_mains', q2: 'ptfe_clockwise', q3: 'warranty_3pct' };
    let quizScore = 0;
    const answers = quizAnswers || {};
    Object.keys(correctKey).forEach((k) => {
      if (answers[k] === correctKey[k]) quizScore += 25;
    });
    const noteBonus = String(practicalNotes || '').trim().length >= 25 ? 25 : 15;
    const totalScore = Math.min(100, quizScore + noteBonus);

    const tier =
      totalScore >= 85 ? 'Master Certified' : totalScore >= 60 ? 'Verified Tier 1' : 'Member';

    const updated = mutateStore((store) => {
      const fixer = (store.serviceproviderprofile || []).find((p) => p.username === username);
      if (!fixer) return null;
      fixer.certScore = totalScore;
      fixer.certificationTier = tier;
      store.certifications.unshift({
        certId: `CERT-${Date.now()}`,
        username,
        category: category || fixer.JobTitle,
        score: totalScore,
        tier,
        createdAt: new Date().toISOString(),
      });
      return { username, score: totalScore, certificationTier: tier };
    });

    if (!updated) return res.status(404).json({ error: 'Fixer profile not found' });
    return res.status(200).json(updated);
  });

  // 7. Live Admin Cooperative Overview & Full Real-Time Dataset
  app.get('/api/admin/overview', (req, res) => {
    const store = loadStore();
    return res.status(200).json({
      serviceProviders: (store.serviceproviderprofile || []).length,
      homeOwners: (store.users || []).length,
      requests: (store.approvedserviceprovider || []).length,
      bookings: (store.bookings || []).length,
      activeBids: (store.bidRequests || []).filter((b) => b.status !== 'paid').length,
      warrantyPoolBalance: (store.warrantyPool && store.warrantyPool.balance) || 0,
      totalTransactions: (store.transactions || []).length,
      totalChatMessages: (store.chatMessages || []).length,
      unreadNotifications: (store.notifications || []).filter((n) => !n.isRead).length,
    });
  });

  app.get('/api/admin/full', (req, res) => {
    const store = loadStore();
    const stripSecret = ({ password, ...rest }) => rest;
    const chatCountByBid = {};
    (store.chatMessages || []).forEach((m) => {
      chatCountByBid[m.bidId] = (chatCountByBid[m.bidId] || 0) + 1;
    });

    return res.status(200).json({
      counts: {
        serviceProviders: (store.serviceproviderprofile || []).length,
        homeOwners: (store.users || []).length,
        pendingApprovals: (store.approvedserviceprovider || []).length,
        bookings: (store.bookings || []).length,
        bidRequests: (store.bidRequests || []).length,
        transactions: (store.transactions || []).length,
        warrantyPoolBalance: (store.warrantyPool && store.warrantyPool.balance) || 0,
        chatMessages: (store.chatMessages || []).length,
      },
      serviceProviders: (store.serviceproviderprofile || []).map(stripSecret),
      homeOwners: (store.users || []).map(stripSecret),
      pendingApprovals: (store.approvedserviceprovider || []).map(stripSecret),
      bookings: store.bookings || [],
      bidRequests: (store.bidRequests || []).map((b) => ({
        ...b,
        chatCount: chatCountByBid[b.bidId] || 0,
      })),
      transactions: store.transactions || [],
      warrantyPool: store.warrantyPool || { balance: 0, totalContributed: 0, totalClaimed: 0, claims: [] },
      recentChats: (store.chatMessages || []).slice(-30).reverse(),
      certifications: store.certifications || [],
    });
  });
}

module.exports = { registerCoopRoutes };

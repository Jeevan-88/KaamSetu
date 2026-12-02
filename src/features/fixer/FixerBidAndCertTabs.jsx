import React, { useState, useEffect, useCallback, useRef } from 'react';
import Axios from 'axios';
import { io } from 'socket.io-client';
import { Box, Typography, Grid, Table, TableBody, TableCell, TableRow } from '@mui/material';
import VerifiedIcon from '@mui/icons-material/Verified';
import GavelIcon from '@mui/icons-material/Gavel';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import LockIcon from '@mui/icons-material/Lock';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import TableChartIcon from '@mui/icons-material/TableChart';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { toast } from 'react-toastify';
import { API_BASE_URL } from '../../config';
import PhotoAnnotationOverlay from '../shared/PhotoAnnotationOverlay';
import BidChatPanel from '../shared/BidChatPanel';
import '../kaamsetu.css';

export const FixerLiveBidsTab = ({ username }) => {
  const [bids, setBids] = useState([]);
  const [counterAmounts, setCounterAmounts] = useState({});
  const [notes, setNotes] = useState({});
  const [briefsByBid, setBriefsByBid] = useState({});
  const [openTableBidId, setOpenTableBidId] = useState(null);
  const [speakingBidId, setSpeakingBidId] = useState(null);
  const [completingBidId, setCompletingBidId] = useState(null);
  const activeAudioRef = useRef(null);

  const loadBids = useCallback(async () => {
    if (!username) return;
    try {
      const res = await Axios.get(`${API_BASE_URL}/api/bids`, {
        params: { fixerUsername: username },
      });
      setBids(res.data || []);
    } catch (err) {
      console.error('Error loading bids:', err);
    }
  }, [username]);

  useEffect(() => {
    loadBids();
    const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
    socket.on('bid:new', loadBids);
    socket.on('bid:updated', loadBids);
    socket.on('bid:accepted', loadBids);
    socket.on('bid:address_shared', loadBids);
    socket.on('job:completed', loadBids);
    socket.on('payment:settled', loadBids);
    return () => {
      socket.disconnect();
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
      }
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [loadBids]);

  const fetchBriefForBid = async (bidId) => {
    if (briefsByBid[bidId]) return briefsByBid[bidId];
    const res = await Axios.get(`${API_BASE_URL}/api/ai/fixer-brief/${bidId}`, {
      params: { fixerUsername: username },
    });
    setBriefsByBid((prev) => ({ ...prev, [bidId]: res.data }));
    return res.data;
  };

  const toggleIssueTable = async (bidId) => {
    if (openTableBidId === bidId) {
      setOpenTableBidId(null);
      return;
    }
    setOpenTableBidId(bidId);
    try {
      const res = await Axios.get(`${API_BASE_URL}/api/ai/fixer-brief/${bidId}`, {
        params: { fixerUsername: username },
      });
      setBriefsByBid((prev) => ({ ...prev, [bidId]: res.data }));
    } catch {
      // Uses card details if brief endpoint busy
    }
  };

  const speakFixerBrief = async (job) => {
    if (speakingBidId === job.bidId) {
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      setSpeakingBidId(null);
      return;
    }

    if (activeAudioRef.current) activeAudioRef.current.pause();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setSpeakingBidId(job.bidId);

    try {
      const brief = await fetchBriefForBid(job.bidId);
      const voiceScript = brief?.voiceScript || `${job.title}. ${job.aiSummary}`;
      const ttsRes = await Axios.post(
        `${API_BASE_URL}/api/voice/speak`,
        { text: voiceScript, language: 'en', persona: 'female' },
        { responseType: 'blob' }
      );
      const url = URL.createObjectURL(ttsRes.data);
      const audio = new Audio(url);
      activeAudioRef.current = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        setSpeakingBidId(null);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        setSpeakingBidId(null);
      };
      await audio.play();
    } catch {
      const text = `${job.title}. ${job.aiSummary}. Customer floor budget is ${job.customerBudget} rupees.`;
      if (window.speechSynthesis) {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'en-IN';
        utter.onend = () => setSpeakingBidId(null);
        window.speechSynthesis.speak(utter);
      } else {
        setSpeakingBidId(null);
      }
    }
  };

  const markWorkDone = async (job) => {
    setCompletingBidId(job.bidId);
    try {
      await Axios.post(`${API_BASE_URL}/api/bids/${job.bidId}/complete`, {
        fixerUsername: username,
        completionNote: `Repair completed by ${username}.`,
      });
      toast.success(`Work marked done! Scannable UPI QR payment sent to ${job.customerName || job.u_username}.`);
      loadBids();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not mark job complete.');
    } finally {
      setCompletingBidId(null);
    }
  };

  const sendOffer = async (bidId, amount, note) => {
    const val = Number(amount);
    if (!Number.isFinite(val) || val < 60) {
      toast.error('Offer amount must be at least ₹60.');
      return;
    }
    try {
      await Axios.post(`${API_BASE_URL}/api/bids/${bidId}/offer`, {
        username,
        amount: val,
        note: note || `Available to complete job for ₹${val}`,
      });
      toast.success(`Submitted offer of ₹${val} for ${bidId}!`);
      loadBids();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not submit offer.');
    }
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        <Box>
          <span className="kaamsetu-badge-certified" style={{ marginBottom: 6 }}>
            <GavelIcon sx={{ fontSize: 14 }} /> Live Cooperative Queue
          </span>
          <Typography variant="h5" fontWeight={700} color="#0F1B4C">
            AI-Diagnosed Customer Requests
          </Typography>
          <Typography variant="body2" color="#17275F">
            Review anonymized AI summaries, accept a customer&apos;s budget directly, or send a counter-offer. You keep <strong>92%</strong> of every completed job.
          </Typography>
        </Box>
      </Box>

      {bids.length === 0 ? (
        <Box className="ks-outline-panel" sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="subtitle1" fontWeight={700} color="#0F1B4C" sx={{ mb: 0.5 }}>
            No matching requests right now
          </Typography>
          <Typography variant="body2" color="#17275F">
            New customer issues matching your trade will appear here in real time.
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {bids.map((job) => {
            const myOffer = (job.bids || []).find((o) => o.username === username);
            return (
              <Box key={job.bidId} className="ks-outline-panel" sx={{ p: { xs: 2.2, md: 3 } }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1.2 }}>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className="kaamsetu-badge-certified">
                      {job.bidId} · {job.status.toUpperCase()}
                    </span>
                    <span className="kaamsetu-chip" style={{ cursor: 'default' }}>
                      {job.category}
                    </span>
                  </Box>
                  <Typography variant="subtitle1" fontWeight={700} color="#0F1B4C">
                    Customer Budget: ₹{job.customerBudget}
                  </Typography>
                </Box>

                <Typography variant="h6" fontWeight={700} color="#0F1B4C" sx={{ mb: 0.4 }}>
                  {job.title}
                </Typography>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, flexWrap: 'wrap', mb: 1.4 }}>
                  <Typography variant="caption" fontWeight={600} color="#17275F">
                    Customer: <strong>{job.customerName}</strong> · Slot: {job.preferredDate} at {job.preferredSlot}
                  </Typography>
                  {job.privacyUnlocked && job.assignedFixer === username ? (
                    <span className="kaamsetu-badge-certified" style={{ borderColor: '#2e7d32', color: '#1b5e20' }}>
                      <LocationOnIcon sx={{ fontSize: 13 }} /> Phone: {job.customerPhone || 'Shared'} ·{' '}
                      {job.addressShared ? job.customerAddress : 'Waiting for address drop'}
                    </span>
                  ) : (
                    <span className="kaamsetu-chip" style={{ fontSize: 11, padding: '2px 10px', cursor: 'default' }}>
                      <LockIcon sx={{ fontSize: 12, verticalAlign: 'text-bottom', mr: 0.4 }} />
                      Privacy Locked until accepted
                    </span>
                  )}
                </Box>

                <Box className="ks-outline-subpanel" sx={{ p: 1.5, mb: 1.4 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 0.8 }}>
                    <Typography variant="caption" fontWeight={700} color="#0689FF">
                      AI Technical Brief
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 0.8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="kaamsetu-chip"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5 }}
                        onClick={() => toggleIssueTable(job.bidId)}
                      >
                        <TableChartIcon sx={{ fontSize: 14 }} />
                        {openTableBidId === job.bidId ? 'Hide Device Table' : 'Device & Issue Table'}
                      </button>
                      <button
                        type="button"
                        className="kaamsetu-chip"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          fontSize: 11.5,
                          backgroundColor: speakingBidId === job.bidId ? '#0F1B4C' : '#E6F0FF',
                          color: speakingBidId === job.bidId ? '#FFFFFF' : '#0F1B4C',
                        }}
                        onClick={() => speakFixerBrief(job)}
                      >
                        <VolumeUpIcon sx={{ fontSize: 14 }} />
                        {speakingBidId === job.bidId ? 'Stop AI Voice Brief' : 'Listen AI Brief (Voice)'}
                      </button>
                    </Box>
                  </Box>
                  <Typography variant="body2" color="#0F1B4C">
                    {job.aiSummary}
                  </Typography>

                  {openTableBidId === job.bidId && (
                    <Box sx={{ mt: 1.4, borderRadius: 2, border: '1px solid #93C5FD', backgroundColor: '#FFFFFF', overflowX: 'auto' }}>
                      <Table size="small">
                        <TableBody>
                          {(briefsByBid[job.bidId]?.tableRows || [
                            { field: 'Ticket ID', detail: job.bidId },
                            { field: 'Device / Issue', detail: job.title },
                            { field: 'Category', detail: job.category },
                            { field: 'AI Diagnosis', detail: job.aiSummary },
                            { field: 'DIY Tried', detail: job.diyAttemptSummary || 'None logged' },
                            { field: 'Safety Level', detail: String(job.safetyLevel || 'caution').toUpperCase() },
                            { field: 'Budget & Slot', detail: `Rs ${job.customerBudget} · ${job.preferredDate} ${job.preferredSlot}` },
                          ]).map((row) => (
                            <TableRow key={row.field}>
                              <TableCell sx={{ fontWeight: 700, color: '#0F1B4C', width: '32%', fontSize: 12 }}>
                                {row.field}
                              </TableCell>
                              <TableCell sx={{ color: '#17275F', fontSize: 12 }}>
                                {row.detail}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </Box>
                  )}
                </Box>

                {job.imageDataUrl && (
                  <Box sx={{ mb: 1.5 }}>
                    <PhotoAnnotationOverlay
                      imageSrc={job.imageDataUrl}
                      annotations={job.visualAnnotations}
                      maxWidth={340}
                      compact
                    />
                  </Box>
                )}

                {job.diyAttemptSummary && (
                  <Box className="ks-outline-subpanel" sx={{ p: 1.4, mb: 1.4, borderColor: '#0F1B4C' }}>
                    <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 0.2 }}>
                      Customer DIY Attempt History
                    </Typography>
                    <Typography variant="caption" color="#17275F">
                      {job.diyAttemptSummary}
                    </Typography>
                  </Box>
                )}

                {myOffer && (
                  <Box className="ks-outline-subpanel" sx={{ p: 1.4, mb: 1.5, borderColor: myOffer.status === 'accepted' ? '#2e7d32' : '#0689FF' }}>
                    <Typography variant="body2" fontWeight={600} color="#0F1B4C">
                      Your Offer: <strong>₹{myOffer.amount}</strong> ({myOffer.status.toUpperCase()}) · {myOffer.note}
                    </Typography>
                  </Box>
                )}

                {job.assignedFixer === username && (
                  <Box sx={{ mb: 1.5 }}>
                    {Boolean(job.latitude && job.longitude && Number(job.latitude) !== 0 && Number(job.longitude) !== 0) && (
                      <Box sx={{ mb: 1 }}>
                        <a
                          href={`https://maps.google.com/?q=${job.latitude},${job.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="kaamsetu-chip"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, textDecoration: 'none', fontSize: 12 }}
                        >
                          <LocationOnIcon sx={{ fontSize: 14 }} /> Open Customer GPS Pin in Maps
                        </a>
                      </Box>
                    )}

                    <BidChatPanel
                      bid={job}
                      role="fixer"
                      currentUsername={username}
                      currentName={username}
                    />

                    <Box sx={{ mt: 1.5, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                      {job.status === 'accepted' && (
                        <button
                          type="button"
                          className="ks-pill-choice active"
                          disabled={completingBidId === job.bidId}
                          onClick={() => markWorkDone(job)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          <CheckCircleIcon fontSize="small" />
                          {completingBidId === job.bidId
                            ? 'Sending QR Invoice...'
                            : `Mark Work Done & Request QR Payment (₹${job.finalAmount || job.customerBudget})`}
                        </button>
                      )}
                      {job.status === 'work_done' && (
                        <span className="kaamsetu-badge-certified" style={{ borderColor: '#0689FF', color: '#0F1B4C' }}>
                          Work Done · Awaiting Customer UPI QR Scan (₹{job.finalAmount || job.customerBudget})
                        </span>
                      )}
                      {job.status === 'paid' && (
                        <span className="kaamsetu-badge-certified" style={{ borderColor: '#2e7d32', color: '#1b5e20' }}>
                          Paid · ₹{job.finalAmount || job.customerBudget} Settled (92% Fixer Payout)
                        </span>
                      )}
                    </Box>
                  </Box>
                )}

                {!['accepted', 'work_done', 'paid'].includes(job.status) && (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', mt: 0.5 }}>
                    <button
                      type="button"
                      className="ks-pill-choice active"
                      style={{ padding: '8px 18px', fontSize: 13 }}
                      onClick={() => sendOffer(job.bidId, job.customerBudget, `Accepted customer budget ₹${job.customerBudget}`)}
                    >
                      Accept ₹{job.customerBudget}
                    </button>
                    <input
                      type="number"
                      min={60}
                      placeholder="Counter ₹"
                      className="ks-oval-input"
                      style={{ width: 120, padding: '8px 14px' }}
                      value={counterAmounts[job.bidId] || ''}
                      onChange={(e) => setCounterAmounts((p) => ({ ...p, [job.bidId]: e.target.value }))}
                    />
                    <input
                      type="text"
                      placeholder="Short note to customer"
                      className="ks-oval-input"
                      style={{ flex: 1, minWidth: 190, padding: '8px 14px' }}
                      value={notes[job.bidId] || ''}
                      onChange={(e) => setNotes((p) => ({ ...p, [job.bidId]: e.target.value }))}
                    />
                    <button
                      type="button"
                      className="ks-pill-choice"
                      style={{ padding: '8px 18px', fontSize: 13 }}
                      onClick={() => sendOffer(job.bidId, counterAmounts[job.bidId] || job.customerBudget, notes[job.bidId])}
                    >
                      Send Counter-Bid
                    </button>
                  </Box>
                )}
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
};

export const FixerCertificationAndEarningsTab = ({ profile, onCertified }) => {
  const [ledger, setLedger] = useState({ transactions: [], fixerEarnings: 0, warrantyPool: { balance: 0 } });
  const [quiz, setQuiz] = useState({ q1: 'off_mains', q2: 'ptfe_clockwise', q3: 'warranty_3pct' });
  const [practicalNotes, setPracticalNotes] = useState(
    'Verified isolation testing, insulated tools usage, and post-repair leak/safety sign-off checklist.'
  );
  const [submitting, setSubmitting] = useState(false);

  const loadLedger = useCallback(async () => {
    if (!profile?.username) return;
    try {
      const res = await Axios.get(`${API_BASE_URL}/api/coop/ledger`, {
        params: { fixerUsername: profile.username },
      });
      setLedger(res.data);
    } catch (err) {
      console.error('Ledger fetch failed:', err);
    }
  }, [profile?.username]);

  useEffect(() => {
    loadLedger();
    const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
    socket.on('payment:settled', loadLedger);
    socket.on('job:completed', loadLedger);
    return () => socket.disconnect();
  }, [loadLedger]);

  const handleCertSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await Axios.post(`${API_BASE_URL}/api/certification/submit`, {
        username: profile.username,
        category: profile.JobTitle,
        practicalNotes,
        quizAnswers: quiz,
      });
      toast.success(`Assessment scored ${res.data.score}/100 · Tier: ${res.data.certificationTier}!`);
      if (onCertified) onCertified(res.data);
    } catch (err) {
      toast.error('Could not submit certification assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Grid container spacing={2}>
        <Grid item xs={12} md={6}>
          <Box className="ks-outline-panel" sx={{ p: 2.5 }}>
            <Typography variant="caption" fontWeight={700} color="#0689FF" sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
              <AccountBalanceWalletIcon fontSize="small" /> COOPERATIVE EARNINGS (92% SHARE)
            </Typography>
            <Typography variant="h4" fontWeight={700} color="#0F1B4C" sx={{ my: 0.6 }}>
              ₹{ledger.fixerEarnings || 0}
            </Typography>
            <Typography variant="caption" color="#17275F">
              Community Warranty Pool Balance: <strong>₹{ledger.warrantyPool?.balance || 0}</strong>
            </Typography>
          </Box>
        </Grid>
        <Grid item xs={12} md={6}>
          <Box className="ks-outline-panel" sx={{ p: 2.5 }}>
            <Typography variant="caption" fontWeight={700} color="#0689FF" sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
              <VerifiedIcon fontSize="small" /> AI SKILL CERTIFICATION TIER
            </Typography>
            <Typography variant="h5" fontWeight={700} color="#0F1B4C" sx={{ my: 0.6 }}>
              {profile.certificationTier || 'Verified Tier 1'}
            </Typography>
            <Typography variant="caption" color="#17275F">
              Score: <strong>{profile.certScore || 88}/100</strong> · Unlocks priority jobs
            </Typography>
          </Box>
        </Grid>
      </Grid>

      <Box className="ks-outline-panel" component="form" onSubmit={handleCertSubmit} sx={{ p: { xs: 2.2, md: 3 } }}>
        <Typography variant="h6" fontWeight={700} color="#0F1B4C" gutterBottom>
          AI-Verified Skill Assessment &amp; Tier Upgrade
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.6 }}>
          <Box>
            <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 0.5 }}>
              1. First step before inspecting an electrical or motor fault?
            </Typography>
            <select
              className="ks-oval-input"
              value={quiz.q1}
              onChange={(e) => setQuiz((p) => ({ ...p, q1: e.target.value }))}
            >
              <option value="off_mains">Isolate main breaker / power supply &amp; test zero voltage</option>
              <option value="live_work">Work carefully with bare hands on live lines</option>
            </select>
          </Box>
          <Box>
            <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 0.5 }}>
              2. Correct plumbing PTFE tape wrapping direction on male threads?
            </Typography>
            <select
              className="ks-oval-input"
              value={quiz.q2}
              onChange={(e) => setQuiz((p) => ({ ...p, q2: e.target.value }))}
            >
              <option value="ptfe_clockwise">Clockwise (same direction the fitting tightens)</option>
              <option value="ptfe_counter">Counter-clockwise loosely</option>
            </select>
          </Box>
          <Box>
            <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 0.5 }}>
              3. How does KaamSetu fund free post-service warranty claims?
            </Typography>
            <select
              className="ks-oval-input"
              value={quiz.q3}
              onChange={(e) => setQuiz((p) => ({ ...p, q3: e.target.value }))}
            >
              <option value="warranty_3pct">3% shared Community Warranty Pool contribution per settled job</option>
              <option value="worker_penalty">Deducting 100% arbitrarily from worker wages</option>
            </select>
          </Box>
          <Box>
            <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 0.5 }}>
              Practical Safety &amp; Tool Summary (AI Evaluated)
            </Typography>
            <textarea
              rows={2}
              className="ks-oval-textarea"
              value={practicalNotes}
              onChange={(e) => setPracticalNotes(e.target.value)}
            />
          </Box>
          <Box>
            <button type="submit" className="ks-pill-choice active" disabled={submitting}>
              {submitting ? 'Evaluating...' : 'Submit AI Skill Assessment'}
            </button>
          </Box>
        </Box>
      </Box>

      <Box className="ks-outline-panel" sx={{ p: { xs: 2.2, md: 3 } }}>
        <Typography variant="h6" fontWeight={700} color="#0F1B4C" gutterBottom>
          Settled Payout Ledger
        </Typography>
        {(ledger.transactions || []).length === 0 ? (
          <Box className="ks-outline-subpanel" sx={{ p: 2, textAlign: 'center', borderStyle: 'dashed' }}>
            <Typography variant="body2" color="#17275F">
              No settled Razorpay payouts yet.
            </Typography>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.2 }}>
            {ledger.transactions.map((tx) => (
              <Box
                key={tx.txId}
                className="ks-outline-subpanel"
                sx={{ p: 1.6, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}
              >
                <span style={{ color: '#0F1B4C' }}>
                  <strong>{tx.txId}</strong> ({tx.u_username}) · Gross ₹{tx.grossAmount}
                </span>
                <strong style={{ color: '#0F1B4C' }}>
                  Your 92% Payout: ₹{tx.fixerPayout} (Warranty Pool: ₹{tx.warrantyContribution})
                </strong>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import Axios from 'axios';
import { io } from 'socket.io-client';
import { Box, Typography, Chip, Alert, Divider } from '@mui/material';
import { toast } from 'react-toastify';
import { API_BASE_URL } from '../../config';
import RazorpayCheckoutModal from '../payments/RazorpayCheckoutModal';
import '../kaamsetu.css';

const CustomerBidsAndWarrantyTab = ({ u_username }) => {
  const [bids, setBids] = useState([]);
  const [ledger, setLedger] = useState({ transactions: [], warrantyPool: { balance: 0, claims: [] } });
  const [payBid, setPayBid] = useState(null);
  const [claimReason, setClaimReason] = useState('');
  const [claimAmount, setClaimAmount] = useState(150);

  const loadData = useCallback(async () => {
    if (!u_username) return;
    try {
      const [bRes, lRes] = await Promise.all([
        Axios.get(`${API_BASE_URL}/api/bids`, { params: { u_username } }),
        Axios.get(`${API_BASE_URL}/api/coop/ledger`, { params: { u_username } }),
      ]);
      setBids(bRes.data || []);
      setLedger(lRes.data || { transactions: [], warrantyPool: { balance: 0, claims: [] } });
    } catch (err) {
      console.error('Failed to load customer cooperative history:', err);
    }
  }, [u_username]);

  useEffect(() => {
    loadData();
    if (!u_username) return undefined;
    const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
    const onRefresh = () => loadData();
    socket.on('bid:updated', onRefresh);
    socket.on('bid:accepted', onRefresh);
    socket.on('bid:address_shared', onRefresh);
    socket.on('job:completed', (job) => {
      if (job && job.u_username === u_username) {
        toast.info(`Work marked complete for ${job.title}! Scan UPI QR to settle ₹${job.finalAmount || job.customerBudget}.`);
      }
      loadData();
    });
    socket.on('payment:settled', onRefresh);
    socket.on('warranty:updated', onRefresh);
    return () => socket.disconnect();
  }, [u_username, loadData]);

  const handleFileClaim = async (e) => {
    e.preventDefault();
    if (!claimReason.trim()) {
      toast.error('Please describe the warranty issue.');
      return;
    }
    try {
      const latestTx = ledger.transactions && ledger.transactions[0];
      await Axios.post(`${API_BASE_URL}/api/warranty/claim`, {
        txId: latestTx ? latestTx.txId : 'Direct Claim',
        u_username,
        fixerUsername: latestTx ? latestTx.fixerUsername : 'demo_fixer',
        reason: claimReason,
        amount: claimAmount,
      });
      toast.success('Free Warranty Pool claim submitted to Cooperative Admin!');
      setClaimReason('');
      loadData();
    } catch (err) {
      toast.error('Could not file warranty claim.');
    }
  };

  const myClaims = (ledger.warrantyPool?.claims || []).filter((c) => c.u_username === u_username);

  return (
    <Box>
      <Typography variant="h6" fontWeight={700} color="#000336" gutterBottom>
        My Reverse-Bids & Escrow Payments
      </Typography>
      {bids.length === 0 ? (
        <Alert severity="info" sx={{ mb: 3 }}>
          No reverse-bid requests yet. Use KaamSetu AI Assistant to diagnose and post a budget!
        </Alert>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 3 }}>
          {bids.map((b) => (
            <Box key={b.bidId} sx={{ p: 2, borderRadius: 2, backgroundColor: '#F5FAFE', border: '1px solid #d5e4fb' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                <strong>{b.title} ({b.bidId})</strong>
                <Chip
                  size="small"
                  label={`${b.status === 'work_done' ? 'PAYMENT DUE (WORK DONE)' : b.status.toUpperCase()} • ₹${b.finalAmount || b.customerBudget}`}
                  sx={{
                    backgroundColor: b.status === 'work_done' ? '#DBEAFE' : b.status === 'paid' ? '#DCFCE7' : '#E6F0FF',
                    color: b.status === 'paid' ? '#166534' : '#0F1B4C',
                    fontWeight: 700,
                  }}
                />
              </Box>
              <Typography variant="caption" color="#5A6473" display="block" sx={{ my: 0.5 }}>
                Slot: {b.preferredDate} at {b.preferredSlot} • Assigned Fixer: {b.assignedFixer || 'Awaiting selection'}
              </Typography>
              {(b.status === 'work_done' || b.status === 'accepted') && (
                <button
                  type="button"
                  className="kaamsetu-btn-primary"
                  style={{ padding: '7px 16px', fontSize: 12, marginTop: 6 }}
                  onClick={() => setPayBid(b)}
                >
                  {b.status === 'work_done'
                    ? `Work Done · Scan UPI QR & Pay ₹${b.finalAmount || b.customerBudget}`
                    : `Scan UPI QR / Pay ₹${b.finalAmount || b.customerBudget}`}
                </button>
              )}
            </Box>
          ))}
        </Box>
      )}

      <Divider sx={{ my: 2 }} />
      <Typography variant="h6" fontWeight={700} color="#000336" gutterBottom>
        Community-Funded Warranty Pool Claims
      </Typography>
      <Typography variant="caption" color="#5A6473" display="block" sx={{ mb: 1.5 }}>
        Shared Pool Balance: <strong>₹{ledger.warrantyPool?.balance || 0}</strong> (3% of every settled job protects customers without penalizing workers)
      </Typography>

      <Box component="form" onSubmit={handleFileClaim} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
        <input
          type="text"
          className="kaamsetu-pill-input"
          style={{ flex: '1 1 260px' }}
          placeholder="Describe follow-up issue under warranty..."
          value={claimReason}
          onChange={(e) => setClaimReason(e.target.value)}
        />
        <input
          type="number"
          min={50}
          max={2000}
          className="kaamsetu-pill-input"
          style={{ width: 120 }}
          value={claimAmount}
          onChange={(e) => setClaimAmount(e.target.value)}
        />
        <button type="submit" className="kaamsetu-btn-primary">
          Claim Warranty
        </button>
      </Box>

      {myClaims.map((clm) => (
        <Box key={clm.claimId} sx={{ p: 1.5, mb: 1, borderRadius: 2, backgroundColor: '#F5FAFE', border: '1px solid #d5e4fb', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span>
            <strong>{clm.claimId}</strong>: {clm.reason}
          </span>
          <Chip size="small" label={`₹${clm.amount} • ${clm.status.toUpperCase()}`} />
        </Box>
      ))}

      <RazorpayCheckoutModal
        open={Boolean(payBid)}
        bid={payBid}
        onClose={() => setPayBid(null)}
        onPaymentSuccess={() => {
          toast.success('Paid via Razorpay Escrow! Warranty protection activated.');
          loadData();
        }}
      />
    </Box>
  );
};

export default CustomerBidsAndWarrantyTab;

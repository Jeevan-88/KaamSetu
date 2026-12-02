import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Divider,
  Chip,
  CircularProgress,
} from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import Axios from 'axios';
import QRCode from 'qrcode';
import { API_BASE_URL } from '../../config';

const PAYMENT_METHODS = [
  { id: 'upi_qr', label: 'Scan UPI QR (GPay / PhonePe / Paytm)' },
  { id: 'razorpay_card', label: 'Razorpay Test Card / NetBanking' },
];

const RazorpayCheckoutModal = ({ open, onClose, bid, onPaymentSuccess }) => {
  const [orderInfo, setOrderInfo] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [upiRef, setUpiRef] = useState('');
  const [method, setMethod] = useState('upi_qr');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const amount = (bid && (bid.finalAmount || bid.customerBudget)) || 200;

  useEffect(() => {
    if (!open || !bid) return;
    setError('');
    setOrderInfo(null);
    setQrDataUrl('');
    setUpiRef(`UPI${Date.now().toString().slice(-8)}`);
    Axios.post(`${API_BASE_URL}/api/payments/create-order`, {
      bidId: bid.bidId,
      amount,
      u_username: bid.u_username,
      fixerUsername: bid.assignedFixer || 'demo_fixer',
    })
      .then(async (res) => {
        setOrderInfo(res.data);
        if (res.data?.upiUri) {
          const url = await QRCode.toDataURL(res.data.upiUri, { width: 185, margin: 1, color: { dark: '#0F1B4C', light: '#FFFFFF' } });
          setQrDataUrl(url);
        }
      })
      .catch(() => setError('Could not initialize payment order.'));
  }, [open, bid, amount]);

  const handleConfirmPayment = async () => {
    if (!orderInfo || !bid) return;
    setProcessing(true);
    setError('');
    try {
      const paymentId = `pay_${Date.now()}`;
      const res = await Axios.post(`${API_BASE_URL}/api/payments/verify`, {
        bidId: bid.bidId,
        orderId: orderInfo.orderId,
        paymentId,
        upiRef: upiRef || `UPI${Date.now().toString().slice(-8)}`,
        paymentMethod: method,
        u_username: bid.u_username,
        fixerUsername: bid.assignedFixer || 'demo_fixer',
        amount,
      });
      onPaymentSuccess(res.data);
      onClose();
    } catch (err) {
      setError('Payment verification failed. Please retry.');
    } finally {
      setProcessing(false);
    }
  };

  const split = orderInfo
    ? orderInfo.split
    : {
        grossAmount: amount,
        fixerPayout: Math.round(amount * 0.92),
        coopOpsFee: Math.round(amount * 0.05),
        warrantyContribution: Math.max(1, amount - Math.round(amount * 0.92) - Math.round(amount * 0.05)),
      };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ backgroundColor: '#0F1B4C', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="subtitle1" fontWeight={700}>
            KaamSetu Razorpay Escrow
          </Typography>
          <Typography variant="caption" sx={{ color: '#c7d9f8' }}>
            {orderInfo?.mode === 'razorpay_live_key' ? 'Razorpay Live Key Mode' : 'Razorpay Cooperative Sandbox'}
          </Typography>
        </Box>
        <LockIcon fontSize="small" />
      </DialogTitle>

      <DialogContent sx={{ pt: 2.5 }}>
        {bid && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Job: <strong>{bid.title}</strong>
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Fixer: <strong>{bid.assignedFixer || 'Assigned Cooperative Member'}</strong>
            </Typography>
          </Box>
        )}

        <Box sx={{ backgroundColor: '#F5FAFE', border: '1px solid #d5e4fb', borderRadius: 2, p: 1.5, mb: 2 }}>
          <Typography variant="subtitle2" fontWeight={700} color="#0F1B4C" gutterBottom>
            Transparent Worker-First Split
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, mb: 0.5 }}>
            <span>Fixer Payout (92%):</span>
            <strong>₹{split.fixerPayout}</strong>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, mb: 0.5 }}>
            <span>Cooperative Ops (5%):</span>
            <span>₹{split.coopOpsFee}</span>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#0689FF' }}>
            <span>Community Warranty Pool (3%):</span>
            <strong>₹{split.warrantyContribution}</strong>
          </Box>
          <Divider sx={{ my: 1 }} />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: 15 }}>
            <strong>Total Escrow Amount</strong>
            <strong style={{ color: '#0F1B4C' }}>₹{split.grossAmount}</strong>
          </Box>
        </Box>

        <Typography variant="caption" fontWeight={600} color="#5A6473" sx={{ display: 'block', mb: 1 }}>
          Select Payment Method
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {PAYMENT_METHODS.map((pm) => (
            <Chip
              key={pm.id}
              label={pm.label}
              onClick={() => setMethod(pm.id)}
              variant={method === pm.id ? 'filled' : 'outlined'}
              sx={{
                justifyContent: 'flex-start',
                backgroundColor: method === pm.id ? '#0F1B4C' : '#fff',
                color: method === pm.id ? '#fff' : '#0F1B4C',
                borderColor: '#0F1B4C',
                fontWeight: 500,
              }}
            />
          ))}
        </Box>

        {method === 'upi_qr' && (
          <Box
            sx={{
              mt: 2,
              p: 1.5,
              borderRadius: 2,
              border: '1.5px dashed #1D4ED8',
              backgroundColor: '#FFFFFF',
              textAlign: 'center',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.7, mb: 0.8 }}>
              <QrCode2Icon sx={{ color: '#0F1B4C', fontSize: 18 }} />
              <Typography variant="caption" fontWeight={700} color="#0F1B4C">
                Scan With Any UPI App (GPay / PhonePe / BHIM)
              </Typography>
            </Box>
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="KaamSetu UPI QR Code"
                style={{ width: 170, height: 170, borderRadius: 10, border: '1px solid #E2E8F0' }}
              />
            ) : (
              <Box sx={{ py: 3 }}>
                <CircularProgress size={22} />
              </Box>
            )}
            <Typography variant="caption" sx={{ display: 'block', mt: 0.7, color: '#334155', fontWeight: 600 }}>
              VPA: {orderInfo?.upiVpa || 'kaamsetu.coop@okaxis'} | Amount: ₹{split.grossAmount}
            </Typography>
            <input
              type="text"
              value={upiRef}
              onChange={(e) => setUpiRef(e.target.value)}
              placeholder="UPI UTR / Reference Number"
              style={{
                width: '100%',
                marginTop: 8,
                padding: '6px 10px',
                borderRadius: 8,
                border: '1px solid #93C5FD',
                fontSize: 12,
                textAlign: 'center',
                color: '#0F1B4C',
              }}
            />
          </Box>
        )}

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, mt: 2, color: '#5A6473' }}>
          <VerifiedUserIcon sx={{ fontSize: 16, color: '#0689FF' }} />
          <Typography variant="caption">
            Includes free 7-day Community Warranty Pool protection.
          </Typography>
        </Box>

        {error && (
          <Typography variant="caption" color="error" sx={{ display: 'block', mt: 1 }}>
            {error}
          </Typography>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <button type="button" className="kaamsetu-btn-outline" onClick={onClose} disabled={processing}>
          Cancel
        </button>
        <button type="button" className="kaamsetu-btn-primary" onClick={handleConfirmPayment} disabled={processing || !orderInfo}>
          {processing ? <CircularProgress size={16} color="inherit" /> : method === 'upi_qr' ? `I've Scanned · Pay ₹${split.grossAmount}` : `Pay ₹${split.grossAmount}`}
        </button>
      </DialogActions>
    </Dialog>
  );
};

export default RazorpayCheckoutModal;

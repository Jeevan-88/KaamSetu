import React, { useState, useEffect, useCallback, useRef } from 'react';
import Axios from 'axios';
import { io } from 'socket.io-client';
import { Box, Typography } from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import ChatIcon from '@mui/icons-material/Chat';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import MyLocationIcon from '@mui/icons-material/MyLocation';
import { toast } from 'react-toastify';
import { API_BASE_URL } from '../../config';
import '../kaamsetu.css';

const BidChatPanel = ({ bid, role, currentUsername, currentName }) => {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const loadMessages = useCallback(async () => {
    if (!bid?.bidId) return;
    try {
      const res = await Axios.get(`${API_BASE_URL}/api/bids/${bid.bidId}/messages`);
      setMessages(res.data?.messages || []);
    } catch {
      // Quiet fallback if backend still starting
    }
  }, [bid?.bidId]);

  useEffect(() => {
    loadMessages();
    if (!bid?.bidId) return undefined;
    const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
    const onMsg = (msg) => {
      if (msg && msg.bidId === bid.bidId) {
        setMessages((prev) => (prev.some((m) => m.msgId === msg.msgId) ? prev : [...prev, msg]));
      }
    };
    socket.on('bid:chat_message', onMsg);
    return () => socket.disconnect();
  }, [bid?.bidId, loadMessages]);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length]);

  const sendMessage = async (e, extraPayload = null) => {
    if (e) e.preventDefault();
    const text = extraPayload?.text || draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const res = await Axios.post(`${API_BASE_URL}/api/bids/${bid.bidId}/messages`, {
        senderRole: role,
        senderUsername: currentUsername,
        senderName: currentName || currentUsername,
        text,
        msgType: extraPayload?.msgType || 'text',
        lat: extraPayload?.lat ?? null,
        lng: extraPayload?.lng ?? null,
      });
      setMessages((prev) => (prev.some((m) => m.msgId === res.data.msgId) ? prev : [...prev, res.data]));
      if (!extraPayload) setDraft('');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not send chat message.');
    } finally {
      setSending(false);
    }
  };

  const handleShareGpsInChat = () => {
    if (!navigator.geolocation) {
      toast.info('Browser GPS is unavailable. Enter address directly above.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        sendMessage(null, {
          text: `Live GPS coordinates shared (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
          msgType: 'location',
          lat,
          lng,
        });
      },
      () => toast.error('Location permission denied in browser.')
    );
  };

  return (
    <Box className="ks-outline-subpanel" sx={{ p: 1.5, mt: 1.5, backgroundColor: '#FFFFFF' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="caption" fontWeight={700} color="#0F1B4C" sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
          <ChatIcon sx={{ fontSize: 15, color: '#0689FF' }} />
          Real-Time Chat ({bid.bidId})
        </Typography>
        {role === 'customer' && (
          <button
            type="button"
            className="kaamsetu-chip"
            style={{ fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            onClick={handleShareGpsInChat}
          >
            <MyLocationIcon sx={{ fontSize: 13 }} /> Share GPS Pin
          </button>
        )}
      </Box>

      <Box
        sx={{
          maxHeight: 210,
          overflowY: 'auto',
          p: 1,
          borderRadius: 2,
          backgroundColor: '#F5FAFE',
          border: '1px solid #DBEAFE',
          display: 'flex',
          flexDirection: 'column',
          gap: 0.8,
          mb: 1,
        }}
      >
        {messages.length === 0 ? (
          <Typography variant="caption" color="#64748B" textAlign="center" sx={{ py: 1.5 }}>
            No messages yet. Say hello or coordinate visit arrival time.
          </Typography>
        ) : (
          messages.map((m) => {
            if (m.msgType === 'system') {
              return (
                <Typography
                  key={m.msgId}
                  variant="caption"
                  sx={{
                    alignSelf: 'center',
                    backgroundColor: '#E6F0FF',
                    color: '#0F1B4C',
                    px: 1.2,
                    py: 0.4,
                    borderRadius: 99,
                    fontSize: 11,
                    fontWeight: 600,
                    textAlign: 'center',
                  }}
                >
                  {m.text}
                </Typography>
              );
            }

            const isMine = m.senderRole === role;
            return (
              <Box
                key={m.msgId}
                sx={{
                  alignSelf: isMine ? 'flex-end' : 'flex-start',
                  maxWidth: '84%',
                  px: 1.3,
                  py: 0.8,
                  borderRadius: 2.5,
                  backgroundColor: isMine ? '#0F1B4C' : '#FFFFFF',
                  color: isMine ? '#FFFFFF' : '#0F1B4C',
                  border: isMine ? 'none' : '1px solid #BFDBFE',
                }}
              >
                <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, fontSize: 10.5, opacity: 0.85 }}>
                  {m.senderName || m.senderUsername} ({m.senderRole})
                </Typography>
                <Typography variant="body2" sx={{ fontSize: 12.5, lineHeight: 1.35 }}>
                  {m.text}
                </Typography>
                {Boolean(m.lat !== null && m.lat !== undefined && m.lng !== null && m.lng !== undefined && Number(m.lat) !== 0 && Number(m.lng) !== 0) && (
                  <a
                    href={`https://maps.google.com/?q=${m.lat},${m.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      marginTop: 4,
                      fontSize: 11,
                      fontWeight: 700,
                      color: isMine ? '#93C5FD' : '#0689FF',
                      textDecoration: 'underline',
                    }}
                  >
                    <LocationOnIcon sx={{ fontSize: 13 }} /> Open Map Location
                  </a>
                )}
              </Box>
            );
          })
        )}
        <div ref={bottomRef} />
      </Box>

      <Box component="form" onSubmit={sendMessage} sx={{ display: 'flex', gap: 0.8 }}>
        <input
          type="text"
          className="ks-oval-input"
          placeholder={role === 'fixer' ? 'Message customer about arrival or parts...' : 'Reply to your fixer in real time...'}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          style={{ flex: 1, padding: '7px 12px', fontSize: 12.5 }}
        />
        <button
          type="submit"
          className="ks-pill-choice active"
          disabled={sending}
          style={{ padding: '7px 14px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <SendIcon sx={{ fontSize: 14 }} /> Send
        </button>
      </Box>
    </Box>
  );
};

export default BidChatPanel;

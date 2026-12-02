import React, { useState, useEffect, useCallback } from 'react';
import Axios from 'axios';
import { io } from 'socket.io-client';
import ServiceProvidersTable from './ServiceProvidersTable';
import HomeOwnersTable from './HomeOwnersTable';
import Requests from './Requests';
import ReportsTable from './ReportsTable';
import WarrantyLedgerPanel from '../features/admin/WarrantyLedgerPanel';
import { API_BASE_URL } from '../config';
import './App.css';

function Home() {
  const [showServiceProvidersTable, setShowServiceProvidersTable] = useState(false);
  const [showHomeOwnersTable, setShowHomeOwnersTable] = useState(false);
  const [showRequests, setShowRequests] = useState(false);
  const [showReportsTable, setShowReportsTable] = useState(false);
  const [showBidsAndChats, setShowBidsAndChats] = useState(true);
  const [showPaymentsTable, setShowPaymentsTable] = useState(true);
  const [showWarrantyLedger, setShowWarrantyLedger] = useState(true);
  const [fullData, setFullData] = useState({
    counts: {
      serviceProviders: 0,
      homeOwners: 0,
      pendingApprovals: 0,
      bookings: 0,
      bidRequests: 0,
      transactions: 0,
      warrantyPoolBalance: 0,
      chatMessages: 0,
    },
    bidRequests: [],
    transactions: [],
    recentChats: [],
  });

  const loadFullAdmin = useCallback(async () => {
    try {
      const res = await Axios.get(`${API_BASE_URL}/api/admin/full`);
      if (res.data) setFullData(res.data);
    } catch (err) {
      console.error('Admin live data fetch failed:', err);
    }
  }, []);

  useEffect(() => {
    loadFullAdmin();
    const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
    const refresh = () => loadFullAdmin();
    socket.on('bid:new', refresh);
    socket.on('bid:updated', refresh);
    socket.on('bid:accepted', refresh);
    socket.on('bid:address_shared', refresh);
    socket.on('bid:chat_message', refresh);
    socket.on('job:completed', refresh);
    socket.on('payment:settled', refresh);
    socket.on('warranty:updated', refresh);
    return () => socket.disconnect();
  }, [loadFullAdmin]);

  const c = fullData.counts || {};

  return (
    <main className='main-container' style={{ backgroundColor: '#F4F8FF', color: '#0F1B4C' }}>
      <div className='main-title' style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h3 style={{ color: '#0F1B4C', margin: 0 }}>KAAMSETU COOPERATIVE ADMIN DASHBOARD</h3>
        <button
          type='button'
          onClick={loadFullAdmin}
          style={{
            backgroundColor: '#FFFFFF',
            color: '#0F1B4C',
            border: '1.5px solid #0F1B4C',
            borderRadius: 999,
            padding: '7px 16px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Refresh Live RDS State
        </button>
      </div>

      <div className='main-cards' style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))' }}>
        <div className='card' onClick={() => setShowServiceProvidersTable((v) => !v)} style={{ backgroundColor: '#E6F0FF', color: '#0F1B4C', border: '1.5px solid #0F1B4C', cursor: 'pointer', minWidth: 0 }}>
          <div className='card-inner'>
            <h3 style={{ color: '#0F1B4C', fontSize: 13, margin: 0 }}>SERVICE PROVIDERS</h3>
          </div>
          <h1 style={{ color: '#0F1B4C', fontSize: 28, margin: '8px 0 0' }}>{String(c.serviceProviders || 0).padStart(2, '0')}</h1>
        </div>

        <div className='card' onClick={() => setShowHomeOwnersTable((v) => !v)} style={{ backgroundColor: '#E6F0FF', color: '#0F1B4C', border: '1.5px solid #0F1B4C', cursor: 'pointer', minWidth: 0 }}>
          <div className='card-inner'>
            <h3 style={{ color: '#0F1B4C', fontSize: 13, margin: 0 }}>HOME OWNERS</h3>
          </div>
          <h1 style={{ color: '#0F1B4C', fontSize: 28, margin: '8px 0 0' }}>{String(c.homeOwners || 0).padStart(2, '0')}</h1>
        </div>

        <div className='card' onClick={() => setShowRequests((v) => !v)} style={{ backgroundColor: '#E6F0FF', color: '#0F1B4C', border: '1.5px solid #0F1B4C', cursor: 'pointer', minWidth: 0 }}>
          <div className='card-inner'>
            <h3 style={{ color: '#0F1B4C', fontSize: 13, margin: 0 }}>APPROVAL REQUESTS</h3>
          </div>
          <h1 style={{ color: '#0F1B4C', fontSize: 28, margin: '8px 0 0' }}>{String(c.pendingApprovals || 0).padStart(2, '0')}</h1>
        </div>

        <div className='card' onClick={() => setShowReportsTable((v) => !v)} style={{ backgroundColor: '#E6F0FF', color: '#0F1B4C', border: '1.5px solid #0F1B4C', cursor: 'pointer', minWidth: 0 }}>
          <div className='card-inner'>
            <h3 style={{ color: '#0F1B4C', fontSize: 13, margin: 0 }}>APPOINTMENTS</h3>
          </div>
          <h1 style={{ color: '#0F1B4C', fontSize: 28, margin: '8px 0 0' }}>{String(c.bookings || 0).padStart(2, '0')}</h1>
        </div>

        <div className='card' onClick={() => setShowBidsAndChats((v) => !v)} style={{ backgroundColor: '#FFFFFF', color: '#0F1B4C', border: '1.5px solid #0689FF', cursor: 'pointer', minWidth: 0 }}>
          <div className='card-inner'>
            <h3 style={{ color: '#0F1B4C', fontSize: 13, margin: 0 }}>BIDS &amp; LIVE CHATS</h3>
          </div>
          <h1 style={{ color: '#0F1B4C', fontSize: 24, margin: '8px 0 0' }}>{String(c.bidRequests || 0).padStart(2, '0')} ({c.chatMessages || 0} msgs)</h1>
        </div>

        <div className='card' onClick={() => setShowPaymentsTable((v) => !v)} style={{ backgroundColor: '#FFFFFF', color: '#0F1B4C', border: '1.5px solid #0689FF', cursor: 'pointer', minWidth: 0 }}>
          <div className='card-inner'>
            <h3 style={{ color: '#0F1B4C', fontSize: 13, margin: 0 }}>QR PAYMENTS</h3>
          </div>
          <h1 style={{ color: '#0F1B4C', fontSize: 28, margin: '8px 0 0' }}>{String(c.transactions || 0).padStart(2, '0')}</h1>
        </div>

        <div className='card' onClick={() => setShowWarrantyLedger((v) => !v)} style={{ backgroundColor: '#0F1B4C', color: '#FFFFFF', border: '1.5px solid #0F1B4C', cursor: 'pointer', minWidth: 0 }}>
          <div className='card-inner'>
            <h3 style={{ color: '#E6F0FF', fontSize: 13, margin: 0 }}>WARRANTY POOL</h3>
          </div>
          <h1 style={{ color: '#FFFFFF', fontSize: 28, margin: '8px 0 0' }}>₹{c.warrantyPoolBalance || 0}</h1>
        </div>
      </div>

      {showBidsAndChats && (
        <div className='service-provider-details' style={{ backgroundColor: '#FFFFFF', color: '#0F1B4C', borderRadius: 14, border: '1.5px solid #BFDBFE', padding: 18, marginBottom: 20 }}>
          <h3 style={{ color: '#0F1B4C', marginTop: 0 }}>Live Reverse-Bids, Dispatches &amp; Chat Audit</h3>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Bid ID</th>
                  <th>Customer</th>
                  <th>Issue / Category</th>
                  <th>Budget</th>
                  <th>Assigned Fixer</th>
                  <th>Location Shared</th>
                  <th>Chats</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(fullData.bidRequests || []).map((b) => (
                  <tr key={b.bidId}>
                    <td><strong>{b.bidId}</strong></td>
                    <td>{b.customerName || b.u_username}</td>
                    <td>{b.title} ({b.category})</td>
                    <td>₹{b.finalAmount || b.customerBudget}</td>
                    <td>{b.assignedFixer || 'Open Bidding'}</td>
                    <td>{b.addressShared ? (b.customerAddress || 'Yes') : 'Hidden'}</td>
                    <td>{b.chatCount || 0}</td>
                    <td><strong>{String(b.status || '').toUpperCase()}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showPaymentsTable && (
        <div className='service-provider-details' style={{ backgroundColor: '#FFFFFF', color: '#0F1B4C', borderRadius: 14, border: '1.5px solid #BFDBFE', padding: 18, marginBottom: 20 }}>
          <h3 style={{ color: '#0F1B4C', marginTop: 0 }}>UPI QR &amp; Razorpay Escrow Settlements (92% / 5% / 3%)</h3>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Tx ID</th>
                  <th>Bid ID</th>
                  <th>Customer</th>
                  <th>Fixer</th>
                  <th>Method / UTR</th>
                  <th>Gross</th>
                  <th>Fixer (92%)</th>
                  <th>Co-op (5%)</th>
                  <th>Warranty (3%)</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(fullData.transactions || []).map((tx) => (
                  <tr key={tx.txId}>
                    <td><strong>{tx.txId}</strong></td>
                    <td>{tx.bidId || '-'}</td>
                    <td>{tx.u_username}</td>
                    <td>{tx.fixerUsername}</td>
                    <td>{(tx.paymentMethod || 'upi_qr').toUpperCase()} {tx.upiRef ? `· ${tx.upiRef}` : ''}</td>
                    <td>₹{tx.grossAmount}</td>
                    <td>₹{tx.fixerPayout}</td>
                    <td>₹{tx.coopOpsFee}</td>
                    <td>₹{tx.warrantyContribution}</td>
                    <td><strong>{String(tx.status || 'settled').toUpperCase()}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showWarrantyLedger && <WarrantyLedgerPanel />}
      {showServiceProvidersTable && <ServiceProvidersTable />}
      {showHomeOwnersTable && <HomeOwnersTable />}
      {showRequests && <Requests />}
      {showReportsTable && <ReportsTable />}
    </main>
  );
}

export default Home;

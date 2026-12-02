import React, { useState, useEffect } from 'react';
import Axios from 'axios';
import { ToastContainer, toast } from 'react-toastify';
import { API_BASE_URL } from '../../config';

function WarrantyLedgerPanel() {
  const [ledger, setLedger] = useState({
    transactions: [],
    warrantyPool: { balance: 0, totalContributed: 0, totalClaimed: 0, claims: [] },
  });

  const loadLedger = () => {
    Axios.get(`${API_BASE_URL}/api/coop/ledger`)
      .then((res) => setLedger(res.data))
      .catch((err) => console.error('Error fetching cooperative ledger:', err));
  };

  useEffect(() => {
    loadLedger();
  }, []);

  const handleResolveClaim = (claimId, status) => {
    Axios.put(`${API_BASE_URL}/api/warranty/claim/${claimId}`, { status })
      .then(() => {
        toast.success(`Warranty claim ${claimId} ${status}`);
        loadLedger();
      })
      .catch((err) => toast.error(err.response?.data?.error || 'Could not update claim'));
  };

  const pool = ledger.warrantyPool || { balance: 0, totalContributed: 0, totalClaimed: 0, claims: [] };

  return (
    <div className="service-provider-details">
      <ToastContainer />
      <h3>Community-Funded Warranty Pool & Cooperative Ledger</h3>
      <p style={{ marginBottom: '12px', color: '#4F5361' }}>
        Pool Balance: <strong>₹{pool.balance}</strong> | Total Contributed (3%):{' '}
        <strong>₹{pool.totalContributed}</strong> | Total Claims Paid: <strong>₹{pool.totalClaimed}</strong>
      </p>

      <h4 style={{ color: '#010916' }}>Warranty Claims</h4>
      <table>
        <thead>
          <tr>
            <th>Claim ID</th>
            <th>Customer</th>
            <th>Fixer</th>
            <th>Reason</th>
            <th>Amount</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {(pool.claims || []).map((claim) => (
            <tr key={claim.claimId}>
              <td>{claim.claimId}</td>
              <td>{claim.u_username}</td>
              <td>{claim.fixerUsername}</td>
              <td>{claim.reason}</td>
              <td>₹{claim.amount}</td>
              <td>{claim.status.toUpperCase()}</td>
              <td>
                {claim.status === 'pending' ? (
                  <>
                    <button
                      className="blue-button"
                      onClick={() => handleResolveClaim(claim.claimId, 'approved')}
                    >
                      Approve
                    </button>{' '}
                    <button
                      className="red-button"
                      onClick={() => handleResolveClaim(claim.claimId, 'rejected')}
                    >
                      Reject
                    </button>
                  </>
                ) : (
                  <span>Resolved</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h4 style={{ marginTop: '24px', color: '#010916' }}>Razorpay Cooperative Split Transactions</h4>
      <table>
        <thead>
          <tr>
            <th>Txn ID</th>
            <th>Customer</th>
            <th>Fixer</th>
            <th>Gross</th>
            <th>Fixer (92%)</th>
            <th>Co-op Ops (5%)</th>
            <th>Warranty (3%)</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {(ledger.transactions || []).map((tx) => (
            <tr key={tx.txId}>
              <td>{tx.txId}</td>
              <td>{tx.u_username}</td>
              <td>{tx.fixerUsername}</td>
              <td>₹{tx.grossAmount}</td>
              <td>₹{tx.fixerPayout}</td>
              <td>₹{tx.coopOpsFee}</td>
              <td>₹{tx.warrantyContribution}</td>
              <td>{tx.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default WarrantyLedgerPanel;

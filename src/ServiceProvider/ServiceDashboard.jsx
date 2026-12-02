import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Axios from 'axios';
import { io } from 'socket.io-client';
import { Box, Container, Grid, Typography, Avatar } from '@mui/material';
import LinearProgress from '@mui/joy/LinearProgress';
import MenuIcon from '@mui/icons-material/Menu';
import GavelIcon from '@mui/icons-material/Gavel';
import EventNoteIcon from '@mui/icons-material/EventNote';
import VerifiedIcon from '@mui/icons-material/Verified';
import PersonIcon from '@mui/icons-material/Person';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import SecurityIcon from '@mui/icons-material/Security';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import LogoutIcon from '@mui/icons-material/Logout';
import HomeIcon from '@mui/icons-material/Home';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useDropzone } from 'react-dropzone';
import logoImg from '../media/logo.png';
import BookingList from './BookingList';
import { FixerLiveBidsTab, FixerCertificationAndEarningsTab } from '../features/fixer/FixerBidAndCertTabs';
import { API_BASE_URL } from '../config';
import '../features/kaamsetu.css';

const UserDashboard = () => {
  const navigate = useNavigate();
  const initialUsername = localStorage.getItem('username') || 'demo_fixer';

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState('bids');
  const [isEditMode, setIsEditMode] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);

  const [serviceProviderData, setServiceProviderData] = useState({});
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [img, setImage] = useState('');
  const [username, setUsername] = useState(initialUsername);
  const [JobTitle, setJobTitle] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [NICnumber, setNICnumber] = useState('');
  const [address, setAddress] = useState('');
  const [qualification, setQualification] = useState('');
  const [Description, setDescription] = useState('');

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const hydrateProfile = useCallback((d) => {
    setServiceProviderData(d || {});
    setUsername(d.username || initialUsername);
    setFirstName(d.firstName || '');
    setLastName(d.lastName || '');
    setImage(d.img || '');
    setJobTitle(d.JobTitle || '');
    setMobileNumber(d.mobileNumber || '');
    setEmail(d.email || '');
    setNICnumber(d.NICnumber || '');
    setAddress(d.address || '');
    setQualification(d.qualification || '');
    setDescription(d.Description || '');
  }, [initialUsername]);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await Axios.get(`${API_BASE_URL}/api/notifications`, {
        params: { role: 'fixer', username: initialUsername },
      });
      setNotifications(res.data?.notifications || []);
      setUnreadCount(res.data?.unreadCount || 0);
    } catch {
      // Quiet fallback
    }
  }, [initialUsername]);

  const markAllNotificationsRead = async () => {
    try {
      await Axios.put(`${API_BASE_URL}/api/notifications/read`, {
        role: 'fixer',
        username: initialUsername,
      });
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Non-blocking
    }
  };

  useEffect(() => {
    Axios.get(`${API_BASE_URL}/profile-data?username=${encodeURIComponent(initialUsername)}`, {
      withCredentials: true,
    })
      .then((response) => {
        if (response.data) hydrateProfile(response.data);
      })
      .catch((error) => {
        console.error('Error fetching service provider data:', error);
      });

    loadNotifications();
    const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
    socket.on('notification:new', (n) => {
      if (n && n.recipientRole === 'fixer' && (n.recipientUsername === initialUsername || n.recipientUsername === 'all')) {
        toast.info(`${n.title}: ${n.message}`);
        loadNotifications();
      }
    });
    socket.on('bid:new', loadNotifications);
    socket.on('bid:accepted', loadNotifications);
    socket.on('payment:settled', loadNotifications);
    return () => socket.disconnect();
  }, [initialUsername, hydrateProfile, loadNotifications]);

  const handleUpdateClick = () => {
    const updatedUserData = {
      firstName,
      lastName,
      img,
      username,
      JobTitle,
      mobileNumber,
      email,
      NICnumber,
      address,
      qualification,
      Description,
    };
    Axios.put(`${API_BASE_URL}/update-profile`, updatedUserData, { withCredentials: true })
      .then(() => {
        setServiceProviderData((prev) => ({ ...prev, ...updatedUserData }));
        toast.success('Fixer profile updated successfully.');
        setIsEditMode(false);
      })
      .catch(() => {
        toast.error('Could not update profile.');
      });
  };

  const handleResetClick = () => {
    hydrateProfile(serviceProviderData);
    setIsEditMode(false);
  };

  const handleDocumentSubmit = (files) => {
    if (!Array.isArray(files) || files.length === 0) {
      toast.info('Drop or select a PDF/DOC document first.');
      return;
    }
    const formData = new FormData();
    files.forEach((file) => formData.append('documents', file));
    Axios.post(`${API_BASE_URL}/upload-documents`, formData, { withCredentials: true })
      .then(() => toast.success('Verification documents uploaded successfully.'))
      .catch(() => toast.error('Error uploading documents.'));
  };

  const { getRootProps, getInputProps } = useDropzone({
    accept: '.pdf, .doc, .docx',
    onDrop: (files) => handleDocumentSubmit(files),
  });

  const handleChangePassword = () => {
    if (newPassword !== confirmNewPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    Axios.post(
      `${API_BASE_URL}/change-password`,
      { username, oldPassword, newPassword },
      { withCredentials: true }
    )
      .then(() => {
        toast.success('Password changed successfully.');
        setOldPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
      })
      .catch(() => {
        toast.error('Error changing password.');
      });
  };

  const handleDeleteAccount = () => {
    if (!window.confirm('Are you sure you want to delete your fixer account? This cannot be undone.')) return;
    Axios.delete(`${API_BASE_URL}/delete-account`, { data: { username } })
      .then(() => {
        toast.success('Account deleted successfully.');
        localStorage.clear();
        navigate('/become-a-fixer');
      })
      .catch(() => {
        toast.error('Error deleting account.');
      });
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/');
  };

  const completeness = (() => {
    const fields = [firstName, lastName, username, JobTitle, mobileNumber, img, email, NICnumber, address, qualification, Description];
    const filled = fields.filter((f) => f !== null && f !== undefined && String(f).trim() !== '').length;
    return Math.round((filled / fields.length) * 100);
  })();

  const NAV_ITEMS = [
    { key: 'bids', label: 'Live AI Requests', icon: <GavelIcon fontSize="small" /> },
    { key: 'notification', label: 'Appointments', icon: <EventNoteIcon fontSize="small" /> },
    { key: 'cert', label: 'AI Skill & Payouts', icon: <VerifiedIcon fontSize="small" /> },
    { key: 'profile', label: 'Fixer Profile', icon: <PersonIcon fontSize="small" /> },
    { key: 'account', label: 'Documents', icon: <UploadFileIcon fontSize="small" /> },
    { key: 'security', label: 'Security', icon: <SecurityIcon fontSize="small" /> },
  ];

  return (
    <Box className="kaamsetu-page">
      <ToastContainer />

      {/* SLIDING WHITE & BLUE HALF-SIDEBAR (Matching Voice AI Workspace) */}
      <aside className={`ks-half-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <Box sx={{ position: 'relative', zIndex: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
            <img
              src={logoImg}
              alt="KaamSetu"
              style={{ height: 30, cursor: 'pointer' }}
              onClick={() => navigate('/')}
            />
          </Box>

          <Box className="ks-outline-subpanel" sx={{ p: 1.5, mb: 2.2, textAlign: 'center' }}>
            <Avatar
              alt={firstName || username}
              src={img ? `${API_BASE_URL}/images/${img}` : undefined}
              sx={{ width: 64, height: 64, mx: 'auto', mb: 1, border: '2px solid #0F1B4C' }}
            />
            <Typography variant="subtitle2" fontWeight={700} color="#0F1B4C" noWrap>
              {`${firstName} ${lastName}`.trim() || username}
            </Typography>
            <Typography variant="caption" color="#0689FF" fontWeight={700} display="block" sx={{ mb: 0.8 }}>
              {JobTitle || 'Verified Fixer'}
            </Typography>
            <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 0.4 }}>
              Profile {completeness}%
            </Typography>
            <LinearProgress
              determinate
              value={completeness}
              size="sm"
              sx={{ '--LinearProgress-radius': '20px', color: '#0F1B4C' }}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8 }}>
            {NAV_ITEMS.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`ks-nav-link ${activeTab === item.key ? 'active' : ''}`}
                onClick={() => setActiveTab(item.key)}
              >
                {item.icon} {item.label}
              </button>
            ))}
          </Box>
        </Box>

        <Box className="ks-profile-footer" sx={{ position: 'relative', zIndex: 2 }}>
          <button
            type="button"
            className="ks-nav-link"
            onClick={() => navigate('/assistant')}
          >
            <AutoAwesomeIcon fontSize="small" /> Customer Voice AI
          </button>
          <button
            type="button"
            className="ks-nav-link"
            onClick={() => navigate('/')}
          >
            <HomeIcon fontSize="small" /> Home
          </button>
          <button
            type="button"
            className="ks-nav-link"
            onClick={handleLogout}
          >
            <LogoutIcon fontSize="small" /> Logout
          </button>
        </Box>
      </aside>

      {/* MAIN BLUE-OUTLINE FIXER STAGE */}
      <main className="ks-main-stage">
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, flexWrap: 'wrap', gap: 1, position: 'relative', zIndex: 5 }}>
          <button
            type="button"
            className="ks-pill-choice"
            style={{ padding: '6px 14px', fontSize: 13 }}
            onClick={() => setSidebarOpen((s) => !s)}
          >
            <MenuIcon fontSize="small" /> Menu
          </button>

          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="kaamsetu-badge-certified">
              Fixer Cooperative · {username}
            </span>
            <button
              type="button"
              className={`ks-pill-choice ${activeTab === 'bids' ? 'active' : ''}`}
              style={{ padding: '6px 14px', fontSize: 12 }}
              onClick={() => setActiveTab('bids')}
            >
              AI Requests
            </button>
            <button
              type="button"
              className={`ks-pill-choice ${activeTab === 'notification' ? 'active' : ''}`}
              style={{ padding: '6px 14px', fontSize: 12 }}
              onClick={() => setActiveTab('notification')}
            >
              Appointments
            </button>
            <button
              type="button"
              className={`ks-pill-choice ${notifDrawerOpen ? 'active' : ''}`}
              style={{ padding: '6px 14px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 5 }}
              onClick={() => setNotifDrawerOpen((v) => !v)}
            >
              <NotificationsActiveIcon sx={{ fontSize: 15 }} />
              Alerts ({unreadCount})
            </button>
            <button
              type="button"
              className="ks-pill-choice"
              style={{ padding: '6px 14px', fontSize: 12 }}
              onClick={() => navigate('/assistant')}
            >
              Voice AI Hub
            </button>
          </Box>
        </Box>

        {notifDrawerOpen && (
          <Container maxWidth="lg" sx={{ mb: 1.5 }}>
            <Box className="ks-outline-panel" sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle2" fontWeight={700} color="#0F1B4C">
                  Live Fixer Notifications ({unreadCount} unread)
                </Typography>
                <button
                  type="button"
                  className="kaamsetu-chip"
                  style={{ fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  onClick={markAllNotificationsRead}
                >
                  <DoneAllIcon sx={{ fontSize: 13 }} /> Mark All Read
                </button>
              </Box>
              {notifications.length === 0 ? (
                <Typography variant="caption" color="#64748B">
                  No alerts yet. New customer jobs matching your trade will appear right here.
                </Typography>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8, maxHeight: 220, overflowY: 'auto' }}>
                  {notifications.slice(0, 12).map((n) => (
                    <Box
                      key={n.notifId}
                      className="ks-outline-subpanel"
                      onClick={() => {
                        setActiveTab('bids');
                        setNotifDrawerOpen(false);
                      }}
                      sx={{
                        p: 1.1,
                        cursor: 'pointer',
                        borderColor: n.isRead ? '#DBEAFE' : '#0689FF',
                        backgroundColor: n.isRead ? '#FFFFFF' : '#E6F0FF',
                      }}
                    >
                      <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block">
                        {n.title}
                      </Typography>
                      <Typography variant="caption" color="#17275F">
                        {n.message}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
            </Box>
          </Container>
        )}

        <Container maxWidth="lg" sx={{ py: 2, pb: 6 }}>
          {activeTab === 'bids' && <FixerLiveBidsTab username={username} />}

          {activeTab === 'notification' && (
            <Box>
              <Typography variant="h5" fontWeight={700} color="#0F1B4C" sx={{ mb: 2 }}>
                Fixer Appointments &amp; Confirmed Slots
              </Typography>
              <BookingList usernameOverride={username} />
            </Box>
          )}

          {activeTab === 'cert' && (
            <FixerCertificationAndEarningsTab
              profile={{ ...serviceProviderData, username, JobTitle }}
              onCertified={(res) =>
                setServiceProviderData((prev) => ({
                  ...prev,
                  certificationTier: res.certificationTier,
                  certScore: res.score,
                }))
              }
            />
          )}

          {activeTab === 'profile' && (
            <Box className="ks-outline-panel" sx={{ p: { xs: 2.5, md: 3.5 } }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5, flexWrap: 'wrap', gap: 1 }}>
                <Typography variant="h5" fontWeight={700} color="#0F1B4C">
                  Your Fixer Profile
                </Typography>
                {isEditMode ? (
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <button type="button" className="ks-pill-choice active" style={{ padding: '7px 16px', fontSize: 13 }} onClick={handleUpdateClick}>
                      Save Profile
                    </button>
                    <button type="button" className="ks-pill-choice" style={{ padding: '7px 16px', fontSize: 13 }} onClick={handleResetClick}>
                      Cancel
                    </button>
                  </Box>
                ) : (
                  <button type="button" className="ks-pill-choice" style={{ padding: '7px 18px', fontSize: 13 }} onClick={() => setIsEditMode(true)}>
                    Edit Details
                  </button>
                )}
              </Box>

              <Grid container spacing={2}>
                {[
                  { label: 'First Name', value: firstName, setter: setFirstName, md: 6 },
                  { label: 'Last Name', value: lastName, setter: setLastName, md: 6 },
                  { label: 'Username', value: username, setter: setUsername, md: 6 },
                  { label: 'Trade Specialization', value: JobTitle, setter: setJobTitle, md: 6 },
                  { label: 'Phone', value: mobileNumber, setter: setMobileNumber, md: 4 },
                  { label: 'Email', value: email, setter: setEmail, md: 4 },
                  { label: 'ID Number', value: NICnumber, setter: setNICnumber, md: 4 },
                  { label: 'Service Area / Address', value: address, setter: setAddress, md: 12 },
                ].map((f) => (
                  <Grid item xs={12} md={f.md} key={f.label}>
                    <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 0.5 }}>
                      {f.label}
                    </Typography>
                    {isEditMode ? (
                      <input
                        type="text"
                        className="ks-oval-input"
                        value={f.value}
                        onChange={(e) => f.setter(e.target.value)}
                      />
                    ) : (
                      <Box className="ks-outline-subpanel" sx={{ px: 2, py: 1.1 }}>
                        <Typography variant="body2" fontWeight={600} color="#0F1B4C">
                          {f.value || 'Not provided'}
                        </Typography>
                      </Box>
                    )}
                  </Grid>
                ))}
                <Grid item xs={12}>
                  <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 0.5 }}>
                    Qualification &amp; Tools Summary
                  </Typography>
                  {isEditMode ? (
                    <textarea
                      rows={2}
                      className="ks-oval-textarea"
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                    />
                  ) : (
                    <Box className="ks-outline-subpanel" sx={{ px: 2, py: 1.2 }}>
                      <Typography variant="body2" color="#0F1B4C">
                        {qualification || 'Not provided'}
                      </Typography>
                    </Box>
                  )}
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 0.5 }}>
                    Bio &amp; Work Experience
                  </Typography>
                  {isEditMode ? (
                    <textarea
                      rows={2}
                      className="ks-oval-textarea"
                      value={Description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  ) : (
                    <Box className="ks-outline-subpanel" sx={{ px: 2, py: 1.2 }}>
                      <Typography variant="body2" color="#0F1B4C">
                        {Description || 'Not provided'}
                      </Typography>
                    </Box>
                  )}
                </Grid>
              </Grid>
            </Box>
          )}

          {activeTab === 'account' && (
            <Box className="ks-outline-panel" sx={{ p: { xs: 2.5, md: 3.5 } }}>
              <Typography variant="h5" fontWeight={700} color="#0F1B4C" gutterBottom>
                Trade Credentials &amp; Verification Documents
              </Typography>
              <Box
                {...getRootProps()}
                className="ks-outline-subpanel"
                sx={{ p: 4, textAlign: 'center', borderStyle: 'dashed', cursor: 'pointer', mb: 2.5 }}
              >
                <input {...getInputProps()} />
                <Typography variant="subtitle1" fontWeight={700} color="#0F1B4C">
                  Drop PDF/DOC certificates here, or click to upload
                </Typography>
                <Typography variant="caption" color="#17275F">
                  Supports Identity ID, Police Clearance, and Trade Accreditation
                </Typography>
              </Box>
              <button
                type="button"
                className="ks-pill-choice active"
                onClick={() => handleDocumentSubmit([])}
              >
                Verify Uploaded Documents
              </button>
            </Box>
          )}

          {activeTab === 'security' && (
            <Box className="ks-outline-panel" sx={{ p: { xs: 2.5, md: 3.5 }, maxWidth: 620 }}>
              <Typography variant="h5" fontWeight={700} color="#0F1B4C" gutterBottom>
                Security Settings
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 3 }}>
                <input
                  type="password"
                  className="ks-oval-input"
                  placeholder="Current password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                />
                <input
                  type="password"
                  className="ks-oval-input"
                  placeholder="New password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <input
                  type="password"
                  className="ks-oval-input"
                  placeholder="Confirm new password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                />
                <Box>
                  <button type="button" className="ks-pill-choice active" onClick={handleChangePassword}>
                    Change Password
                  </button>
                </Box>
              </Box>
              <Box className="ks-outline-subpanel" sx={{ p: 2, borderColor: '#d32f2f' }}>
                <Typography variant="subtitle2" fontWeight={700} color="#b71c1c" gutterBottom>
                  Delete Fixer Account
                </Typography>
                <Typography variant="caption" color="#17275F" display="block" sx={{ mb: 1.5 }}>
                  Permanent action. Once removed, your fixer history cannot be restored.
                </Typography>
                <button
                  type="button"
                  className="ks-pill-choice"
                  style={{ borderColor: '#d32f2f', color: '#b71c1c' }}
                  onClick={handleDeleteAccount}
                >
                  Delete Account
                </button>
              </Box>
            </Box>
          )}
        </Container>
      </main>
    </Box>
  );
};

export default UserDashboard;

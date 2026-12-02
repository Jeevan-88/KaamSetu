import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Box, Container, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import HomeIcon from '@mui/icons-material/Home';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import Footer from './Footer';
import '../features/kaamsetu.css';

const GUIDE_TABS = [
  { path: '/CompGuide', label: 'Complete Guide' },
  { path: '/AppGuide', label: 'Appointment Steps' },
  { path: '/FixerDetails', label: 'Fixer Standards' },
  { path: '/Terms', label: 'User Terms' },
];

const GuideShell = ({ title, subtitle, children }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <Box
      sx={{
        bgcolor: '#E6F0FF',
        color: '#0F1B4C',
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Container maxWidth="md" sx={{ py: 4, flex: 1 }}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1.2,
            mb: 3,
          }}
        >
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ks-pill-choice active"
              style={{ padding: '7px 16px', fontSize: 13 }}
              onClick={() => navigate('/assistant')}
            >
              <ArrowBackIcon fontSize="small" />
              <AutoAwesomeIcon fontSize="small" /> AI Assistant
            </button>
            <button
              type="button"
              className="ks-pill-choice"
              style={{ padding: '7px 16px', fontSize: 13 }}
              onClick={() => navigate('/')}
            >
              <HomeIcon fontSize="small" /> Home
            </button>
          </Box>

          <Box sx={{ display: 'flex', gap: 0.8, flexWrap: 'wrap' }}>
            {GUIDE_TABS.map((tab) => (
              <button
                key={tab.path}
                type="button"
                className="kaamsetu-chip"
                style={
                  pathname === tab.path
                    ? { backgroundColor: '#0F1B4C', color: '#ffffff', borderColor: '#0F1B4C' }
                    : undefined
                }
                onClick={() => navigate(tab.path)}
              >
                {tab.label}
              </button>
            ))}
          </Box>
        </Box>

        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Typography
            variant="h3"
            sx={{ fontSize: { xs: '1.75rem', md: '2.25rem' }, fontWeight: 700, color: '#0F1B4C', mb: 0.8 }}
          >
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="body2" sx={{ color: '#17275F', fontWeight: 500 }}>
              {subtitle}
            </Typography>
          )}
        </Box>

        <Box
          className="ks-outline-panel"
          sx={{
            p: { xs: 2.5, md: 4 },
            color: '#0F1B4C',
            '& h6, & .MuiTypography-h6': { color: '#0F1B4C', fontWeight: 700 },
            '& p, & li, & .MuiTypography-root': { color: '#17275F' },
          }}
        >
          {children}
        </Box>
      </Container>
      <Footer />
    </Box>
  );
};

export default GuideShell;

import React from 'react';
import { Box, Typography, Avatar, Grid } from '@mui/material';
import VerifiedIcon from '@mui/icons-material/Verified';
import { API_BASE_URL } from '../config';
import '../features/kaamsetu.css';

const CustomCard = ({ table, handleTableSelect }) => {
  return (
    <Box
      className="ks-outline-panel"
      sx={{
        p: { xs: 2.2, md: 2.8 },
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        gap: 2.5,
        alignItems: { xs: 'stretch', sm: 'center' },
      }}
    >
      <Avatar
        alt={`${table.firstName || ''} ${table.lastName || ''}`}
        src={table.img ? `${API_BASE_URL}/images/${table.img}` : undefined}
        sx={{
          width: 112,
          height: 112,
          border: '2px solid #0F1B4C',
          bgcolor: '#ffffff',
          color: '#0F1B4C',
          fontWeight: 700,
          fontSize: 32,
          mx: { xs: 'auto', sm: 0 },
          flexShrink: 0,
        }}
      >
        {(table.firstName || table.username || 'K')[0]}
      </Avatar>

      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 0.4 }}>
          <Typography variant="h6" fontWeight={700} color="#0F1B4C">
            {table.firstName} {table.lastName}
          </Typography>
          {table.certificationTier && (
            <span className="kaamsetu-badge-certified">
              <VerifiedIcon sx={{ fontSize: 13 }} /> {table.certificationTier}
            </span>
          )}
        </Box>

        <Typography variant="subtitle2" fontWeight={700} color="#0689FF" sx={{ mb: 1.2 }}>
          {table.JobTitle || 'Verified Cooperative Specialist'}
        </Typography>

        <Box className="ks-outline-subpanel" sx={{ p: 1.5, mb: 1.8 }}>
          <Typography variant="body2" color="#0F1B4C" sx={{ mb: 1 }}>
            {table.Description || 'Verified KaamSetu trade partner ready for safe, fair-wage service calls.'}
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={6}>
              <Typography variant="caption" color="#17275F" fontWeight={600} display="block">
                Completed Jobs
              </Typography>
              <Typography variant="subtitle2" fontWeight={700} color="#0F1B4C">
                {table.completedJobs || 34}
              </Typography>
            </Grid>
            <Grid item xs={6}>
              <Typography variant="caption" color="#17275F" fontWeight={600} display="block">
                Rating
              </Typography>
              <Typography variant="subtitle2" fontWeight={700} color="#0F1B4C">
                {table.rating || 4.8} / 5.0
              </Typography>
            </Grid>
          </Grid>
        </Box>

        <Box sx={{ display: 'flex', gap: 1.2, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ks-pill-choice active"
            style={{ padding: '8px 20px', fontSize: 13.5, flex: 1 }}
            onClick={() => handleTableSelect(table.username)}
          >
            Appoint {table.firstName || 'Fixer'} Now
          </button>
        </Box>
      </Box>
    </Box>
  );
};

export default CustomCard;

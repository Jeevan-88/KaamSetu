import React from 'react';
import { Box, Typography } from '@mui/material';
import GuideShell from './GuideShell';

const CompleteGuide = () => {
  return (
    <GuideShell
      title="KaamSetu Complete Platform Guide"
      subtitle="Safety-First AI Self-Fix Coaching, Privacy-Protected Fixer Dispatch, and Cooperative Appointments"
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        <Box className="ks-outline-subpanel" sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>
            1. Voice &amp; Camera AI Diagnosis (DIY First, Safety Always)
          </Typography>
          <Typography variant="body2" sx={{ lineHeight: 1.7 }}>
            Pick English, Hindi, Telugu, or your regional language and speak naturally. KaamSetu diagnoses across 58,000+ repair procedures and general engineering expertise. Safe issues invite you to choose <strong>TRY! DIY!</strong> (one calm conversational step at a time with live camera verification) or <strong>Appoint a Fixer</strong>. Hazardous faults like LPG gas leaks or sparking 230V switchboards automatically lock DIY and connect a verified specialist.
          </Typography>
        </Box>

        <Box className="ks-outline-subpanel" sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>
            2. Privacy-Safe Cooperative Fixer Dispatch &amp; Reverse Bidding
          </Typography>
          <Typography variant="body2" sx={{ lineHeight: 1.7 }}>
            When you appoint a fixer, you set your fair cooperative budget (starting at ₹60 minimum floor) and preferred slot. Only matching certified fixers receive the AI technical summary and any DIY steps already checked. Your phone number and exact home address stay locked until you accept a fixer&apos;s offer and share your address inside Appointments.
          </Typography>
        </Box>

        <Box className="ks-outline-subpanel" sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>
            3. Fair 92% Worker Share &amp; 3% Community Warranty Pool
          </Typography>
          <Typography variant="body2" sx={{ lineHeight: 1.7 }}>
            Every completed service settles through escrow where the verified technician keeps 92% directly, 5% maintains cooperative platform infrastructure, and 3% builds the Community Warranty Pool to safeguard repeat repairs.
          </Typography>
        </Box>

        <Box className="ks-outline-subpanel" sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>
            4. Fixer Onboarding &amp; AI Certification Standards
          </Typography>
          <Typography variant="body2" sx={{ lineHeight: 1.7 }}>
            Technicians complete identity checks, background verification, and AI safety assessments to earn Verified Tier status. Fixers see anonymized customer budgets, issue summaries, and DIY escalation history before placing an offer or accepting a slot.
          </Typography>
        </Box>
      </Box>
    </GuideShell>
  );
};

export default CompleteGuide;

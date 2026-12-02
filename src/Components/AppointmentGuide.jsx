import React from "react";
import GuideShell from "./GuideShell";
import { Box, Typography } from "@mui/material";

const AppointmentGuide = () => {
  return (
    <GuideShell
      title="Appointment Guide"
      subtitle="Step-by-step flow from Voice AI diagnosis to privacy-safe fixer arrival"
    >
      <Box sx={{ typography: 'body1' }}>
        <Typography variant="h6" sx={{ my: 2 }}>
          Step 1: Describe Your Issue by Voice or Text
        </Typography>
        <Typography sx={{ my: 1.5, lineHeight: 1.6 }}>
          Choose English, Hindi, Telugu, or your preferred regional language and speak naturally to KaamSetu AI Assistant.
        </Typography>

        <Typography variant="h6" sx={{ my: 2 }}>
          Step 2: Try Safe DIY or Appoint a Verified Fixer
        </Typography>
        <Typography sx={{ my: 1.5, lineHeight: 1.6 }}>
          For safe household fixes, walk through guided voice steps with optional live camera inspection. Whenever you need an expert, tap Appoint a Fixer and set your fair budget starting at ₹60.
        </Typography>

        <Typography variant="h6" sx={{ my: 2 }}>
          Step 3: Review Cooperative Bids &amp; Share Address Safely
        </Typography>
        <Typography sx={{ my: 1.5, lineHeight: 1.6 }}>
          Only matching verified specialists view your anonymized issue summary. Once you accept a fixer offer in Appointments, share your address in chat to unlock phone coordination and pay securely via Razorpay escrow after service completion.
        </Typography>
      </Box>
    </GuideShell>
  );
};

export default AppointmentGuide;

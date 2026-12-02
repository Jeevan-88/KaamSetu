import React from "react";
import GuideShell from "./GuideShell";
import { Box, Typography } from "@mui/material";

const TermsCondition = () => {
  return (
    <GuideShell
      title="Homeowner Terms & Conditions"
      subtitle="Privacy protection, fair service pricing, and warranty coverage rules"
    >
      <Box sx={{ typography: 'body1' }}>
        <Typography variant="h6" sx={{ my: 2 }}>
          1. Introduction
        </Typography>
        <Typography sx={{ my: 1.5, lineHeight: 1.6 }}>
          Welcome to KaamSetu. These terms govern homeowner usage of KaamSetu Voice AI assistance and verified cooperative booking services.
        </Typography>

        <Typography variant="h6" sx={{ my: 2 }}>
          2. Privacy-Locked Requests &amp; Service Quality
        </Typography>
        <Typography sx={{ my: 1.5, lineHeight: 1.6 }}>
          Your phone number and home address remain private until you accept a fixer bid. Homeowners agree to provide safe access once a slot is confirmed, while fixers uphold KaamSetu safety and warranty standards backed by the 3% Community Warranty Pool.
        </Typography>

        <Typography variant="h6" sx={{ my: 2 }}>
          3. Contact Information
        </Typography>
        <Typography sx={{ my: 1.5, lineHeight: 1.6 }}>
          For any questions or dispute mediation, contact KaamSetu support at kaamsetu@gmail.com.
        </Typography>
      </Box>
    </GuideShell>
  );
};

export default TermsCondition;

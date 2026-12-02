import React from "react";
import GuideShell from "./GuideShell";
import { Box, Typography } from "@mui/material";

const FixerDetails = () => {
  return (
    <GuideShell
      title="Fixer Details & Cooperative Policies"
      subtitle="Verification, safety compliance, and code of conduct for verified technicians"
    >
      <Box sx={{ typography: 'body1' }}>
        <Typography variant="h6" sx={{ my: 2 }}>
          1. Introduction
        </Typography>
        <Typography sx={{ my: 2, lineHeight: 1.6 }}>
          Welcome to KaamSetu. These terms and policies outline the cooperative standards for verified service providers on the platform.
        </Typography>

        <Typography variant="h6" sx={{ my: 2 }}>
          2. Fixer Registration and Verification
        </Typography>
        <Typography sx={{ my: 2, lineHeight: 1.6 }}>
          Registration Process: To become a service provider on KaamSetu, individuals register with identity proof, contact details, and trade qualifications. Verification covers:
        </Typography>
        <Box component="ul" sx={{ pl: 3, lineHeight: 1.8 }}>
          <li>Identity Verification: Cross-checking provided identification documents with registration details.</li>
          <li>Skill and Qualification Check: Assessing trade skills, AI safety quiz score, and tool readiness.</li>
          <li>Background Check: Reviewing clean service history before account activation.</li>
        </Box>

        <Typography variant="h6" sx={{ my: 2 }}>
          3. Fair Payouts &amp; Account Standards
        </Typography>
        <Typography sx={{ my: 2, lineHeight: 1.6 }}>
          Verified fixers keep 92% of completed job payments while maintaining ethical conduct, punctuality, and isolation safety protocols. Breach of customer privacy or safety standards can result in account suspension.
        </Typography>

        <Typography variant="h6" sx={{ my: 2 }}>
          4. Contact Information
        </Typography>
        <Typography sx={{ my: 2, lineHeight: 1.6 }}>
          For any inquiries regarding fixer policies, contact the KaamSetu support team at kaamsetu@gmail.com.
        </Typography>
      </Box>
    </GuideShell>
  );
};

export default FixerDetails;

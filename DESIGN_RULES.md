# KaamSetu Engineering & AI Guardrails (SIH26089)

## Non-Negotiable UI/UX Rules (Paste into any AI tool before coding)
1. **Palette:** Light wash `#E6F0FF` / `#F5FAFE`, primary navy `#0F1B4C` / `#000336` / `#17275F`, slate `#687690` / `#5A6473`, link highlight `#0689FF`.
2. **Typography & Shapes:** Use `"Poppins", sans-serif`, `#fff` elevated cards (`border-radius: 15px`), `#f0f0f0` pill inputs (`55px`), and `kaamsetu-btn-primary` / `CustomButton`.
3. **Never Modify Core Shell Unrequested:** Do NOT alter `src/Components/Hero.jsx`, `src/Components/Navbar.jsx`, `src/Login/login.css`, or global styles unless assigned.
4. **Environment URLs:** Never hardcode `localhost:3001`; always import `API_BASE_URL` from `src/config.js`.
5. **Branch Policy:** Push to `feat/<module>` only and open a PR to `main` (reviewed by Team Lead Avula Jeevan Yadav).

## Team Ownership Map
- **Avula Jeevan Yadav (`12308799`):** Lead, Cloud/DevOps, Vercel + AWS, PR merges, Core UI integration.
- **Gunnam Neeraj Sai Kumar (`12310122`):** `login-app-backend/aiService.js` (AI Vision, Safety-Risk Gate, iFixit API, Whisper/gTTS).
- **Cherukupally Manideep Sai (`12311071`):** Socket.io & Reverse-Bidding APIs (`login-app-backend/coopRoutes.js`).
- **M Bhanu Teja (`12316724`):** Razorpay Escrow & Cooperative Warranty Pool Ledger (`src/features/payments/`).
- **R Charan Reddy (`12314433`):** Fixer Certification & Cooperative Admin Analytics (`src/Admin/`, `src/features/admin/`).
- **Bandaru Akhil Kumar Reddy (`12309269`):** Customer Self-Help, Voice/Step Box & Booking UI (`src/features/assistant/`, `src/features/customer/`).

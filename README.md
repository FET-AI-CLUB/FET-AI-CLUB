# FET Artificial Intelligence Club Website

Official open-source website and member platform for the **FET Artificial Intelligence Club (Faculty of Engineering & Technology, University of Buea)**.

Built with **React + TypeScript + Vite** on the frontend and **Supabase** (Auth, PostgreSQL, Row Level Security, and Realtime) on the backend.

## Features

- **Public Club Showcase:** Home, About Us & Core Team, Initiatives (*FET Labs*, *FET HackAI*), Events & Opportunities, Journal Club, Blog, and Interactive Tutorials with code snippets & concept checks.
- **Role-Based Member Portal (`/portal/`):**
  - Registration (`/connect/`) and Admin approval flow (**Member** vs. **Core Team**).
  - **QR Code Session Check-In** (`/checkin/?code=...`) with live camera scanning and manual fallback.
  - **Attendance Rank Badges:** *Spark* → *Bronze* → *Silver* → *Gold* → *Diamond*.
  - **Core Team Studio:** Approved Core Team facilitators can publish blog articles, tutorials, events, Journal Club breakdowns, launch workshop QR check-ins, and host live quiz games.
- **Admin Console (`/admin/`):** Approve/decline registrations, assign Member vs. Core Team roles, manage the private members directory, generate session QR codes, and host live quizzes.
- **FET Quiz Arena (`/quiz/`):** Blooket-style live multiplayer quiz games (*Classic*, *Gold Quest*, *Crypto Hack*) synced across devices via **Supabase Realtime**.

## Local Setup (Open-Source Contributors)

1. **Clone and install dependencies:**
   ```bash
   git clone https://github.com/FET-AI-CLUB/FET-AI-CLUB.git
   cd FET-AI-CLUB
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your own Supabase **Project URL** and **Anon / Publishable Key**:
   ```bash
   cp .env.example .env
   ```

3. **Set up the Supabase database:**
   Open your Supabase project → **SQL Editor**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and run it.

4. **Start the development server:**
   ```bash
   npm run dev
   ```

## Links

- **GitHub:** https://github.com/FET-AI-CLUB
- **LinkedIn:** https://www.linkedin.com/company/145418704/

import {
  ARCHIVE_YEARS,
  BADGE_TIERS,
  CLUB_INFO,
  CLUB_PRINCIPLES,
  LAB_DOMAINS,
  type BlogPost,
  type ClubEvent,
  type CoreTeamMember,
  type JournalEntry,
  type TutorialItem,
} from '../data/clubData';
import { clubDataService } from './clubDataService';

export interface FetAiLink {
  label: string;
  to: string;
}

export interface FetAiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  links?: FetAiLink[];
  source?: 'gemini' | 'knowledge';
}

interface ClubSnapshot {
  events: ClubEvent[];
  tutorials: TutorialItem[];
  coreTeam: CoreTeamMember[];
  journal: JournalEntry[];
  blogPosts: BlogPost[];
  fetchedAt: number;
}

let cachedSnapshot: ClubSnapshot | null = null;
const CACHE_TTL_MS = 60_000;

export const FET_AI_QUICK_PROMPTS: string[] = [
  'Upcoming dates & events',
  'How do I join the club?',
  'Core Team members',
  'QR attendance & badges',
  'How does Quiz Arena work?',
  'Tutorials & Research Labs',
];

async function getClubSnapshot(): Promise<ClubSnapshot> {
  if (cachedSnapshot && Date.now() - cachedSnapshot.fetchedAt < CACHE_TTL_MS) {
    return cachedSnapshot;
  }
  const [events, tutorials, coreTeam, journal, blogPosts] = await Promise.all([
    clubDataService.getEvents(),
    clubDataService.getTutorials(),
    clubDataService.getCoreTeam(),
    clubDataService.getJournalEntries(),
    clubDataService.getBlogPosts(),
  ]);
  cachedSnapshot = {
    events,
    tutorials,
    coreTeam,
    journal,
    blogPosts,
    fetchedAt: Date.now(),
  };
  return cachedSnapshot;
}

function buildSystemContext(snapshot: ClubSnapshot, currentPath: string): string {
  const eventsText = snapshot.events
    .map((e) => `- ${e.title} | ${e.date} | ${e.location} (${e.track}): ${e.description}`)
    .join('\n');

  const tutorialsText = snapshot.tutorials
    .map((t) => `- ${t.title} (${t.category}, ${t.metadata}): ${t.summary} [link: /learn/tutorials/${t.slug}/]`)
    .join('\n');

  const archiveText = ARCHIVE_YEARS.map(
    (y) => `- ${y.label} (${y.sessions.length} sessions) [link: /our-initiatives/tutorials/${y.slug}/]`
  ).join('\n');

  const coreText = snapshot.coreTeam
    .map((m) => `- ${m.name}: ${m.role}`)
    .join('\n');

  const pillarsText = LAB_DOMAINS.map((p) => `- ${p.title}: ${p.description}`).join('\n');

  const journalText = snapshot.journal
    .map((j) => `- ${j.title} (${j.paper}) — ${j.date}, presented by ${j.presenter}: ${j.summary}`)
    .join('\n');

  const blogText = snapshot.blogPosts
    .map((b) => `- ${b.title} (${b.date}, ${b.readTime}, by ${b.author}): ${b.excerpt} [link: /blog/${b.slug}/]`)
    .join('\n');

  const badgesText = BADGE_TIERS.map(
    (b) => `- ${b.tier}: ${b.minSessions}+ sessions (${b.tagline})`
  ).join('\n');

  return [
    `You are FET AI, the helpful, friendly official assistant for ${CLUB_INFO.fullName} at the ${CLUB_INFO.faculty}, ${CLUB_INFO.school} (affiliated with ${CLUB_INFO.association}).`,
    `Current page the visitor is viewing: ${currentPath}`,
    `Always answer concisely and accurately using ONLY the club context below. Never invent private member details, passwords, or QR secret tokens. Never expose internal database or backend implementation details.`,
    ``,
    `CLUB OVERVIEW:`,
    `- Name: ${CLUB_INFO.fullName} (${CLUB_INFO.shortName})`,
    `- University & Faculty: ${CLUB_INFO.school} · ${CLUB_INFO.faculty}`,
    `- Student Association: ${CLUB_INFO.association}`,
    `- Primary Focus: ${CLUB_INFO.primaryFocus} (from supervised/unsupervised ML, regression, trees, and PyTorch deep learning to real-world engineering & edge ML)`,
    `- Tagline: ${CLUB_INFO.tagline}`,
    `- Contact Email: ${CLUB_INFO.email}`,
    `- GitHub: ${CLUB_INFO.githubUrl}`,
    `- LinkedIn: ${CLUB_INFO.linkedinUrl}`,
    `- Principles: ${CLUB_PRINCIPLES.join('; ')}`,
    ``,
    `SITE NAVIGATION ROUTES:`,
    `- Home: /`,
    `- About Us & Core Team: /about-us/#core-team`,
    `- Our Initiatives: /our-initiatives/`,
    `- Tutorials: /our-initiatives/tutorials/`,
    `- FET Research Labs: /our-initiatives/fet-labs/`,
    `- Events & Opportunities: /our-initiatives/opportunities/`,
    `- Journal Club: /our-initiatives/journal-club/`,
    `- Blog: /blog/`,
    `- Join the Club (registration form): /connect/`,
    `- Member Portal (sign in, QR check-in, attendance, badges, quiz standings): /portal/`,
    `- Live Quiz Arena (Classic, Gold Quest, Crypto Hack): /quiz/`,
    ``,
    `HOW JOINING & APPROVAL WORK:`,
    `1. Go to /connect/ and submit your full name, email, WhatsApp number, department, year of study, track interest, goals, and chosen password.`,
    `2. A confirmation popup appears showing your request is pending admin approval, and an email is sent confirming receipt.`,
    `3. Once a club administrator approves you (as Member or Core Team), you receive a welcome confirmation email and can sign in at /portal/ with your email and password.`,
    ``,
    `QR ATTENDANCE & BADGE TIERS:`,
    `- Approved members check in during club sessions via the Member Portal (/portal/) by scanning the live session QR code or entering the session code.`,
    `- Badge tiers:`,
    badgesText,
    ``,
    `LIVE QUIZ ARENA (/quiz/):`,
    `- Modes: Classic, Gold Quest (open chests: gain/double/steal/swap gold), and Crypto Hack (mine/shield/hack FET-Coin).`,
    `- Enter the Game ID (PIN) shared by the host, pick a nickname and avatar, and join.`,
    `- Every question has its own timer set by the host and advances simultaneously for all players when time ends.`,
    `- Points reward both accuracy and speed (faster correct answers earn higher points).`,
    `- Points accumulate on monthly and global leaderboards visible inside the Member Portal (/portal/).`,
    ``,
    `CORE TEAM (${snapshot.coreTeam.length}):`,
    coreText,
    ``,
    `UPCOMING EVENTS & DATES (${snapshot.events.length}):`,
    eventsText,
    ``,
    `PUBLISHED TUTORIALS (${snapshot.tutorials.length}):`,
    tutorialsText,
    ``,
    `TUTORIAL ARCHIVES:`,
    archiveText,
    ``,
    `FET LABS APPLIED DOMAINS (5):`,
    pillarsText,
    ``,
    `JOURNAL CLUB:`,
    journalText,
    ``,
    `BLOG POSTS:`,
    blogText,
  ].join('\n');
}

function answerFromKnowledge(query: string, snapshot: ClubSnapshot, currentPath: string): {
  text: string;
  links: FetAiLink[];
} {
  const q = query.toLowerCase().trim();

  if (/\b(hi|hello|hey|good morning|good afternoon|good evening|yo|sup)\b/.test(q) && q.length < 35) {
    return {
      text: `Hello! I'm **FET AI**, your guide to the **${CLUB_INFO.fullName}**.\n\nAsk me about upcoming event dates, how to join, the Core Team, QR attendance & badges, Live Quiz Arena rules, tutorials, FET Research Labs, or where to find anything in the app.`,
      links: [
        { label: 'Events & Dates', to: '/our-initiatives/opportunities/' },
        { label: 'Join the Club', to: '/connect/' },
        { label: 'Quiz Arena', to: '/quiz/' },
      ],
    };
  }

  if (/(event|date|when|schedule|upcoming|workshop|hackathon|seminar|where|location|meet|session|calendar|time)/.test(q)) {
    const lines = snapshot.events
      .map((e) => `• **${e.title}**\n  ${e.date} · ${e.location} (${e.track})`)
      .join('\n');
    return {
      text: `Here are the upcoming **FET AI Club** events and dates:\n\n${lines}\n\nRemember to check in with the session QR code inside your Member Portal when you attend!`,
      links: [
        { label: 'View Events & Opportunities', to: '/our-initiatives/opportunities/' },
        { label: 'Open Member Portal', to: '/portal/' },
      ],
    };
  }

  if (/(join|register|apply|sign ?up|become a member|membership|approval|pending|whatsapp|password|account)/.test(q)) {
    return {
      text: `Here is how to join **${CLUB_INFO.fullName}**:\n\n1. Open **Join & Connect** and fill in your name, email, WhatsApp number, department, year of study, track interest, goals, and password.\n2. You'll see a confirmation popup and receive an email noting your request is pending admin approval.\n3. Once an admin approves your request (as **Member** or **Core Team**), you'll get a welcome email and can sign in at the **Member Portal** to scan QR codes, track badges, and play live quizzes.`,
      links: [
        { label: 'Join the Club', to: '/connect/' },
        { label: 'Member Portal', to: '/portal/' },
      ],
    };
  }

  if (/(core team|team|leader|coordinator|facilitator|secretary|director|who runs|committee|ryann|durkheim|rudolf|emily|emmanuel|ferdinand|david)/.test(q)) {
    const list = snapshot.coreTeam.map((m) => `• **${m.name}** — ${m.role}`).join('\n');
    return {
      text: `Here is the **FET AI Club Core Team** (${snapshot.coreTeam.length} members):\n\n${list}`,
      links: [{ label: 'Meet the Core Team', to: '/about-us/#core-team' }],
    };
  }

  if (/(qr|attend|check ?in|badge|spark|bronze|silver|gold|diamond|streak|present|scan)/.test(q)) {
    const tiers = BADGE_TIERS.map((b) => `• **${b.tier}** — ${b.minSessions}+ sessions (${b.tagline})`).join('\n');
    return {
      text: `**QR Attendance & Badges:**\nDuring each live club session, the host displays a QR code and session code. Approved members open the **Member Portal**, scan the QR code (or type the code), and get marked present immediately.\n\n**Badge tiers:**\n${tiers}`,
      links: [{ label: 'Open Member Portal', to: '/portal/' }],
    };
  }

  if (/(quiz|blooket|game|pin|gold quest|crypto hack|classic|leaderboard|standing|points|score|rank|timer|month)/.test(q)) {
    return {
      text: `**Live Quiz Arena** lets members compete together in real time:\n\n• **Modes:** Classic, Gold Quest (gain/double/steal/swap gold chests), and Crypto Hack (mine/shield/hack FET-Coin).\n• **How to play:** Open the **Quiz Arena**, enter the Game ID shared by the host, pick a nickname & avatar, and join.\n• **Timing & scoring:** Each question uses its own host-set countdown timer and advances simultaneously for everyone when time runs out. Faster correct answers earn more points.\n• **Standings:** Your points accumulate into **monthly** and **global** leaderboards inside your Member Portal.`,
      links: [
        { label: 'Enter Quiz Arena', to: '/quiz/' },
        { label: 'View My Standings', to: '/portal/' },
      ],
    };
  }

  if (/(tutorial|learn|course|slide|archive|machine learning|regression|neural|transformer|attention|python|series)/.test(q)) {
    const tuts = snapshot.tutorials
      .map((t) => `• **${t.title}** (${t.category}) — ${t.sessionLabel}`)
      .join('\n');
    const arch = ARCHIVE_YEARS.map((y) => `• ${y.label} (${y.sessions.length} archived sessions)`).join('\n');
    return {
      text: `**Published Tutorials:**\n${tuts}\n\n**Academic Year Curriculum:**\n${arch}\n\nApproved members can track completed tutorials right inside each lesson and in the Member Portal.`,
      links: [
        { label: 'Browse Tutorials', to: '/our-initiatives/tutorials/' },
        { label: '2026-2027 Curriculum', to: '/our-initiatives/tutorials/2026-2027/' },
      ],
    };
  }

  if (/(lab|research|domain|pillar|robotics|edge|safe|healthcare|project|squad)/.test(q)) {
    const domains = LAB_DOMAINS.map((p) => `• **${p.code} · ${p.title}** — ${p.description}`).join('\n');
    return {
      text: `**FET Labs** pairs student squads across **five applied build domains**:\n\n${domains}`,
      links: [
        { label: 'Explore FET Labs', to: '/our-initiatives/fet-labs/' },
        { label: 'Our Initiatives', to: '/our-initiatives/' },
      ],
    };
  }

  if (/(journal|paper|reading group|vaswani|diffusion|superposition)/.test(q)) {
    const papers = snapshot.journal
      .map((j) => `• **${j.title}** (${j.date}) — ${j.paper}`)
      .join('\n');
    return {
      text: `**Journal Club** is our open AI paper reading group:\n\n${papers}`,
      links: [{ label: 'Visit Journal Club', to: '/our-initiatives/journal-club/' }],
    };
  }

  if (/(blog|article|essay|read|post|news)/.test(q)) {
    const posts = snapshot.blogPosts
      .map((b) => `• **${b.title}** (${b.date} · ${b.readTime})`)
      .join('\n');
    return {
      text: `Latest essays on the **FET AI Club Blog**:\n\n${posts}`,
      links: [{ label: 'Read the Blog', to: '/blog/' }],
    };
  }

  if (/(contact|email|github|linkedin|social|reach|partner|sponsor|enquiry|inquiry)/.test(q)) {
    return {
      text: `You can reach **${CLUB_INFO.fullName}** at:\n\n• **Email:** ${CLUB_INFO.email}\n• **GitHub:** ${CLUB_INFO.githubUrl}\n• **LinkedIn:** ${CLUB_INFO.linkedinUrl}\n\nFor membership applications, use the **Join & Connect** page.`,
      links: [{ label: 'Join & Connect', to: '/connect/' }],
    };
  }

  if (/(principle|value|ethic|rule|mission|about|what is|who are|fetsa|buea|faculty|focus|machine learning)/.test(q)) {
    const rules = CLUB_PRINCIPLES.map((p) => `• ${p}`).join('\n');
    return {
      text: `**${CLUB_INFO.fullName}** (${CLUB_INFO.school} · ${CLUB_INFO.faculty} · ${CLUB_INFO.association})\n*${CLUB_INFO.tagline}*\n\nOur workshops and research tracks center on Machine Learning — from statistical foundations and regression to neural networks and applied engineering systems.\n\n**Our Core Principles:**\n${rules}`,
      links: [
        { label: 'About Us', to: '/about-us/' },
        { label: 'ML Tutorials', to: '/our-initiatives/tutorials/' },
      ],
    };
  }

  if (/(dark|light|theme|color|mode|navigate|page|menu|find|lost|help|what can you)/.test(q)) {
    return {
      text: `You're currently on **\`${currentPath}\`**. Here are the main areas of the app:\n\n• **Home** — overview & quick links\n• **About Us** — mission, principles & Core Team\n• **Initiatives** — Tutorials, FET Labs, Events & Journal Club\n• **Quiz Arena** — live multiplayer quizzes\n• **Join & Connect** — apply for membership\n• **Member Portal** — sign in, QR check-in, badges & standings\n\nYou can also switch between light and dark mode using the theme toggle in the top bar.`,
      links: [
        { label: 'Home', to: '/' },
        { label: 'Initiatives', to: '/our-initiatives/' },
        { label: 'Member Portal', to: '/portal/' },
      ],
    };
  }

  return {
    text: `I didn't find an exact match for that yet, but I can help you with:\n\n• **Upcoming events & dates**\n• **How to join & approval status**\n• **Core Team members & roles**\n• **QR attendance & badge tiers**\n• **Live Quiz Arena rules & standings**\n• **Tutorials, FET Labs, Journal Club & Blog**\n\nTry clicking one of the quick prompts below or asking with a bit more detail!`,
    links: [
      { label: 'Events & Dates', to: '/our-initiatives/opportunities/' },
      { label: 'Tutorials', to: '/our-initiatives/tutorials/' },
      { label: 'Join the Club', to: '/connect/' },
    ],
  };
}

function getProxyUrl(): string | null {
  const raw = import.meta.env.VITE_FET_AI_PROXY_URL as string | undefined;
  if (!raw || !raw.trim()) return null;
  return raw.trim();
}

export const fetAiAssistantService = {
  isGeminiProxyConfigured(): boolean {
    return getProxyUrl() !== null;
  },

  async ask(
    message: string,
    history: FetAiMessage[],
    currentPath: string
  ): Promise<{ text: string; links: FetAiLink[]; source: 'gemini' | 'knowledge' }> {
    const snapshot = await getClubSnapshot();
    const proxyUrl = getProxyUrl();

    if (proxyUrl) {
      try {
        const systemContext = buildSystemContext(snapshot, currentPath);
        const recentHistory = history.slice(-8).map((m) => ({
          role: m.role === 'user' ? 'user' : 'model',
          text: m.text,
        }));

        const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
        const reqHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
        if (anonKey) {
          reqHeaders.apikey = anonKey;
          reqHeaders.Authorization = `Bearer ${anonKey}`;
        }

        const res = await fetch(proxyUrl, {
          method: 'POST',
          headers: reqHeaders,
          body: JSON.stringify({
            message,
            history: recentHistory,
            systemContext,
            currentPath,
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as { reply?: string };
          if (data.reply && data.reply.trim()) {
            const fallbackLinks = answerFromKnowledge(message, snapshot, currentPath).links;
            return {
              text: data.reply.trim(),
              links: fallbackLinks,
              source: 'gemini',
            };
          }
        }
      } catch {
        // Fall through cleanly to built-in club guide
      }
    }

    const local = answerFromKnowledge(message, snapshot, currentPath);
    return {
      text: local.text,
      links: local.links,
      source: 'knowledge',
    };
  },
};

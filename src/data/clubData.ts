export interface TutorialSlide {
  kicker: string;
  heading: string;
  paragraphs: string[];
  code?: string;
}

export interface ConceptCheck {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface TutorialItem {
  slug: string;
  title: string;
  metadata: string;
  category: 'Foundations' | 'Deep Learning' | 'LLMs & Agents';
  series: string;
  sessionLabel: string;
  summary: string;
  slides: TutorialSlide[];
  conceptCheck: ConceptCheck;
}

export interface ArchiveSession {
  number: string;
  title: string;
  topic: string;
  notesSummary: string;
}

export interface ArchiveYear {
  slug: string;
  label: string;
  shortLabel: string;
  description: string;
  repoUrl: string;
  sessions: ArchiveSession[];
}

export interface JournalEntry {
  id: string;
  title: string;
  paper: string;
  date: string;
  presenter: string;
  summary: string;
}

export interface BlogPost {
  slug: string;
  title: string;
  date: string;
  readTime: string;
  author: string;
  role: string;
  excerpt: string;
  body: string[];
}

export interface ClubEvent {
  id: string;
  title: string;
  date: string;
  location: string;
  track: string;
  description: string;
}

export interface CoreTeamMember {
  id: string;
  name: string;
  role: string;
  department: string;
  initials: string;
}

export type AttendanceBadgeTier = 'Spark' | 'Bronze' | 'Silver' | 'Gold' | 'Diamond';

export interface BadgeMeta {
  tier: AttendanceBadgeTier;
  minSessions: number;
  nextTier?: AttendanceBadgeTier;
  nextThreshold?: number;
  tagline: string;
  color: string;
}

export const BADGE_TIERS: BadgeMeta[] = [
  {
    tier: 'Spark',
    minSessions: 0,
    nextTier: 'Bronze',
    nextThreshold: 2,
    tagline: 'New member — just getting started at FET AI Club',
    color: '#655b6a',
  },
  {
    tier: 'Bronze',
    minSessions: 2,
    nextTier: 'Silver',
    nextThreshold: 5,
    tagline: 'Consistent attendee — 2+ sessions completed',
    color: '#a86434',
  },
  {
    tier: 'Silver',
    minSessions: 5,
    nextTier: 'Gold',
    nextThreshold: 9,
    tagline: 'Active builder — 5+ sessions completed',
    color: '#6e7c91',
  },
  {
    tier: 'Gold',
    minSessions: 9,
    nextTier: 'Diamond',
    nextThreshold: 15,
    tagline: 'Core contributor — 9+ sessions completed',
    color: '#b8860b',
  },
  {
    tier: 'Diamond',
    minSessions: 15,
    tagline: 'Legend — 15+ sessions attended',
    color: '#5367d9',
  },
];

export function getBadgeForCount(count: number): BadgeMeta {
  let current = BADGE_TIERS[0];
  for (const tier of BADGE_TIERS) {
    if (count >= tier.minSessions) {
      current = tier;
    }
  }
  return current;
}

export const CLUB_INFO = {
  shortName: 'FET AI Club',
  fullName: 'FET Artificial Intelligence Club',
  school: 'University of Buea',
  faculty: 'Faculty of Engineering & Technology (FET)',
  association: 'FET Students Association (FETSA)',
  primaryFocus: 'Machine Learning & Applied AI',
  tagline:
    'Machine Learning & Applied AI at the Faculty of Engineering & Technology, University of Buea. Learn, research and build with us.',
  email: 'fetaiclub1@gmail.com',
  githubUrl: 'https://github.com/FET-AI-CLUB',
  linkedinUrl: 'https://www.linkedin.com/company/145418704/',
  quote: {
    text: '“Artificial intelligence is the new electricity — and student engineers are wiring the grid.”',
    author: 'FET Artificial Intelligence Club',
    role: 'Faculty of Engineering & Technology (FET · FETSA) · University of Buea',
  },
};

export const INSTITUTION_SEALS = [
  {
    id: 'ub',
    src: '/logo-ub.png',
    abbr: 'UB',
    name: 'University of Buea',
    alt: 'University of Buea official crest',
  },
  {
    id: 'fet',
    src: '/logo-fet.png',
    abbr: 'FET',
    name: 'Faculty of Engineering & Technology',
    alt: 'Faculty of Engineering and Technology official seal',
  },
  {
    id: 'fetsa',
    src: '/logo-fetsa.png',
    abbr: 'FETSA',
    name: 'FET Students Association',
    alt: 'FET Students Association official seal',
  },
] as const;

export const PUBLISHED_TUTORIALS: TutorialItem[] = [
  {
    slug: 'intro-to-machine-learning',
    title: 'Intro to Machine Learning',
    metadata: 'Machine Learning Tutorial Series · Session 1',
    category: 'Foundations',
    series: 'Machine Learning Tutorial Series',
    sessionLabel: 'Session 1 of 4',
    summary:
      'From explicit rules to learned representations: supervised vs. unsupervised learning, loss functions, and building your first train/validation split.',
    slides: [
      {
        kicker: 'Slide 01 · Motivation',
        heading: 'Why learn from data instead of writing rules?',
        paragraphs: [
          'Traditional software asks an engineer to specify every edge case by hand. That works well for deterministic protocols, but breaks down on sensor streams, vision, and natural language.',
          'Machine learning flips the workflow: we supply input-output pairs and a parameterised model family, then use optimisation to discover the mapping automatically.',
        ],
      },
      {
        kicker: 'Slide 02 · Taxonomy',
        heading: 'The three core learning paradigms',
        paragraphs: [
          'Supervised learning maps inputs x to labels y (regression for continuous values, classification for discrete classes). Unsupervised learning discovers latent structure such as clusters or low-dimensional manifolds without labels.',
          'Reinforcement learning trains an agent through sequential trial-and-error interactions with an environment to maximise cumulative reward.',
        ],
      },
      {
        kicker: 'Slide 03 · Generalisation',
        heading: 'Training error is not real-world performance',
        paragraphs: [
          'A high-capacity model can memorise training noise while failing completely on unseen campus or lab data. Always hold out validation and test sets before tuning hyperparameters.',
          'Watch the bias-variance trade-off: high bias underfits the underlying physics; high variance overfits random fluctuations in your sample.',
        ],
        code: `import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.linear_model import Ridge

X = np.random.randn(200, 4)
y = X @ np.array([2.5, -1.2, 0.4, 3.0]) + 0.2 * np.random.randn(200)

X_train, X_val, y_train, y_val = train_test_split(X, y, test_size=0.2, random_state=42)
model = Ridge(alpha=1.0).fit(X_train, y_train)
print("Validation R^2:", round(model.score(X_val, y_val), 4))`,
      },
      {
        kicker: 'Slide 04 · Key Takeaways',
        heading: 'Checklist before your next experiment',
        paragraphs: [
          '1. Inspect data distributions and missing values before touching a neural network.',
          '2. Start with a simple linear or tree baseline so you know whether complexity actually helps.',
          '3. Log your random seeds, feature scaling, and validation metrics consistently.',
        ],
      },
    ],
    conceptCheck: {
      question:
        'Why do we evaluate a trained model on a held-out validation set rather than the training set?',
      options: [
        'Training error only measures memorisation and hides overfitting on unseen data.',
        'Validation sets run faster because they use fewer matrix multiplications.',
        'Scikit-learn requires at least three separate arrays to compute gradients.',
      ],
      correctIndex: 0,
      explanation:
        'A high-capacity model can achieve near-zero training error by memorising noise; held-out validation checks real generalisation.',
    },
  },
  {
    slug: 'multivariate-regression',
    title: 'Multivariate Regression',
    metadata: '2026/27 · Session 2',
    category: 'Foundations',
    series: 'Machine Learning Tutorial Series',
    sessionLabel: 'Session 2 of 4',
    summary:
      'Vectorised linear models, normal equations, gradient descent intuition, and L1/L2 regularisation for noisy engineering datasets.',
    slides: [
      {
        kicker: 'Slide 01 · Formulation',
        heading: 'Predicting from multiple correlated features',
        paragraphs: [
          'In real engineering systems—whether estimating battery thermal drift or network latency—outcomes depend on dozens of interacting variables.',
          'We write predictions concisely in matrix form as y_hat = Xw + b, where each row of X is one observation and w holds our learned feature weights.',
        ],
      },
      {
        kicker: 'Slide 02 · Objective & Optimisation',
        heading: 'Minimising Mean Squared Error',
        paragraphs: [
          'We measure fit with Mean Squared Error: L(w) = (1 / N) ||Xw - y||^2. Because this objective is convex, any local minimum is the global minimum.',
          'For moderate feature counts, the Normal Equation gives an exact closed-form answer. For large streaming datasets, iterative Gradient Descent scales cleanly.',
        ],
        code: `import numpy as np

def gradient_descent(X, y, lr=0.05, steps=300):
    n, d = X.shape
    w = np.zeros(d)
    for _ in range(steps):
        grad = (2 / n) * X.T @ (X @ w - y)
        w -= lr * grad
    return w`,
      },
      {
        kicker: 'Slide 03 · Regularisation',
        heading: 'Preventing exploding weights with Ridge & Lasso',
        paragraphs: [
          'When two sensors measure nearly the same physical quantity, unregularised weights can swing wildly in opposite directions to cancel out.',
          'Adding an L2 penalty (Ridge) shrinks weights smoothly towards zero; adding an L1 penalty (Lasso) encourages exact zeros for automatic feature selection.',
        ],
      },
    ],
    conceptCheck: {
      question:
        'Which regularisation penalty encourages sparse weights (driving less informative feature weights to exact zero)?',
      options: ['L2 penalty (Ridge)', 'L1 penalty (Lasso)', 'Learning rate warmup'],
      correctIndex: 1,
      explanation:
        'Because the L1 norm has sharp corners along the coordinate axes, optimisation naturally lands on exact zero weights for redundant features.',
    },
  },
  {
    slug: 'neural-networks-from-scratch',
    title: 'Neural Networks & Backpropagation',
    metadata: '2026/27 · Session 3',
    category: 'Deep Learning',
    series: 'Machine Learning Tutorial Series',
    sessionLabel: 'Session 3 of 4',
    summary:
      'Non-linear activation functions, computation graphs, and implementing reverse-mode automatic differentiation in ~30 lines of Python.',
    slides: [
      {
        kicker: 'Slide 01 · Beyond Linearity',
        heading: 'Why stacking linear layers is not enough',
        paragraphs: [
          'Two matrix multiplications in sequence collapse into a single linear transformation. Without a non-linearity such as ReLU or GELU between layers, depth adds zero expressive power.',
          'Composing affine maps with element-wise activations lets multi-layer perceptrons approximate arbitrary continuous functions.',
        ],
      },
      {
        kicker: 'Slide 02 · Computation Graphs',
        heading: 'Backpropagation is just the chain rule',
        paragraphs: [
          'Every forward pass records elementary operations in a directed acyclic graph. During the backward pass, each node multiplies incoming upstream gradients by its local derivative.',
        ],
        code: `import torch

x = torch.tensor([2.0, -1.5], requires_grad=True)
w = torch.tensor([0.8, 1.2], requires_grad=True)
loss = ((x * w).sum() - 1.0) ** 2
loss.backward()

print("dL/dw:", w.grad)  # exact reverse-mode gradients`,
      },
      {
        kicker: 'Slide 03 · Training Stability',
        heading: 'Initialisation, normalisation, and AdamW',
        paragraphs: [
          'Keep activations well-scaled across layers using Kaiming/Xavier initialisation and LayerNorm or BatchNorm.',
          'Pair AdamW with cosine learning-rate decay as a reliable starting recipe for deep architectures.',
        ],
      },
    ],
    conceptCheck: {
      question: 'What happens if you stack 10 linear layers with no activation function in between?',
      options: [
        'It learns 10x more non-linear decision boundaries.',
        'It collapses mathematically into a single linear transformation.',
        'Gradients automatically double at each hidden layer.',
      ],
      correctIndex: 1,
      explanation:
        'A composition of linear maps W_n(...W_2(W_1 x)) is equivalent to one matrix W_eq x; non-linearities like ReLU or GELU are essential for depth.',
    },
  },
  {
    slug: 'transformers-and-attention',
    title: 'Transformers & Attention Mechanisms',
    metadata: 'Applied AI Series · Session 4',
    category: 'LLMs & Agents',
    series: 'Applied AI & Agents Series',
    sessionLabel: 'Session 4 of 4',
    summary:
      'Queries, Keys, Values, causal masking, and how modern language models process context in parallel.',
    slides: [
      {
        kicker: 'Slide 01 · Sequence Modelling',
        heading: 'Replacing recurrence with self-attention',
        paragraphs: [
          'Recurrent networks process tokens one step at a time, creating sequential bottlenecks and forgetting distant context.',
          'Self-attention lets every token directly attend to every other token in parallel using learned Query, Key, and Value projections.',
        ],
      },
      {
        kicker: 'Slide 02 · Scaled Dot-Product Attention',
        heading: 'The equation powering modern LLMs',
        paragraphs: [
          'We compute compatibility scores QK^T / sqrt(d_k), apply causal masking for autoregressive generation, and take softmax weights over Value vectors.',
        ],
        code: `import torch
import torch.nn.functional as F
import math

def attention(Q, K, V, mask=None):
    d_k = Q.size(-1)
    scores = (Q @ K.transpose(-2, -1)) / math.sqrt(d_k)
    if mask is not None:
        scores = scores.masked_fill(mask == 0, float('-inf'))
    weights = F.softmax(scores, dim=-1)
    return weights @ V`,
      },
      {
        kicker: 'Slide 03 · From Models to Agents',
        heading: 'Tool use, retrieval, and evaluation',
        paragraphs: [
          'At FET AI Club, we pair transformer fundamentals with practical evaluation harnesses: structured outputs, tool calling, and grounded retrieval rather than unverified demos.',
        ],
      },
    ],
    conceptCheck: {
      question: 'Why do we divide QK^T by sqrt(d_k) inside scaled dot-product attention?',
      options: [
        'To keep dot-product variance near 1 so softmax does not saturate into tiny gradients.',
        'To ensure Query and Value matrices always have identical row counts.',
        'To remove the need for positional encodings.',
      ],
      correctIndex: 0,
      explanation:
        'As head dimension d_k grows, dot products grow in variance; dividing by sqrt(d_k) keeps softmax well-conditioned during backpropagation.',
    },
  },
];

export const ARCHIVE_YEARS: ArchiveYear[] = [
  {
    slug: '2024-2025',
    label: '2024/25',
    shortLabel: '2024-2025',
    description:
      'Materials from the 2024/25 tutorial series, kept for self-study. The original live campus sessions have finished.',
    repoUrl: 'https://github.com/FET-AI-CLUB/ml-tutorials-2024-25',
    sessions: [
      { number: '0', title: 'Introduction to AI & Campus Compute Setup', topic: 'Foundations', notesSummary: 'Python environments, Conda/uv, and Git workflows for ML projects.' },
      { number: '1', title: 'Introduction to Scientific Python & NumPy', topic: 'Tooling', notesSummary: 'Vectorised arrays, broadcasting, and Pandas data hygiene.' },
      { number: '2', title: 'Linear & Multivariate Regression', topic: 'Supervised ML', notesSummary: 'OLS, gradient descent, and loss surfaces.' },
      { number: '3', title: 'Classification & Logistic Regression', topic: 'Supervised ML', notesSummary: 'Cross-entropy loss, precision/recall, and ROC curves.' },
      { number: '4', title: 'Trees, Ensembles & Feature Engineering', topic: 'Applied ML', notesSummary: 'Random forests, gradient boosting, and tabular benchmarks.' },
      { number: '5', title: 'Neural Networks in PyTorch', topic: 'Deep Learning', notesSummary: 'Autograd, DataLoaders, and training loops.' },
      { number: '6', title: 'Visual Computing & CNNs', topic: 'Computer Vision', notesSummary: 'Convolutions, pooling, and transfer learning with ResNet.' },
      { number: '7', title: 'Generative Visual Computing', topic: 'Generative AI', notesSummary: 'Autoencoders, VAEs, and diffusion intuition.' },
      { number: '8', title: 'Sequence Models & Attention', topic: 'NLP', notesSummary: 'Tokenisation, embeddings, and self-attention.' },
      { number: '9', title: 'Introduction to Transformers & Tool Agents', topic: 'LLMs', notesSummary: 'Decoder-only architectures, prompting, and structured tool calls.' },
    ],
  },
  {
    slug: '2023-2024',
    label: '2023/24',
    shortLabel: '2023-2024',
    description:
      'Materials from the 2023/24 inaugural FET AI Club series, preserved for reference and self-paced study.',
    repoUrl: 'https://github.com/FET-AI-CLUB/ml-tutorials-2023-24',
    sessions: [
      { number: '0', title: 'Setting Up Your ML Toolkit', topic: 'Tooling', notesSummary: 'Jupyter notebooks, Colab, and reproducible dependencies.' },
      { number: '1', title: 'Probability & Linear Algebra Refresher', topic: 'Maths', notesSummary: 'Matrix derivatives, eigenvalues, and Bayes rule.' },
      { number: '2', title: 'Regression & Bias-Variance Trade-off', topic: 'Supervised ML', notesSummary: 'Polynomial features and regularisation.' },
      { number: '3', title: 'Support Vector Machines & Clustering', topic: 'Classical ML', notesSummary: 'Margins, kernels, and k-means.' },
      { number: '4', title: 'Deep Feedforward Networks', topic: 'Deep Learning', notesSummary: 'Backpropagation and activation design.' },
      { number: '5', title: 'Convolutional Networks for Engineering Imagery', topic: 'Vision', notesSummary: 'Defect detection and spatial feature maps.' },
      { number: '6', title: 'Intro to Reinforcement Learning', topic: 'Control', notesSummary: 'MDPs, Q-learning, and policy gradients.' },
    ],
  },
];

export const EARLIER_GITHUB_SERIES = [
  { label: '2021/22: Season 1 — Foundations', url: 'https://github.com/FET-AI-CLUB/season-1-foundations' },
  { label: '2022/23: Season 2 — Deep Learning & Vision', url: 'https://github.com/FET-AI-CLUB/season-2-deep-learning' },
  { label: '2023/24: Season 3 — Transformers & Agents', url: 'https://github.com/FET-AI-CLUB/season-3-transformers' },
];

export const RESEARCH_PILLARS = [
  {
    title: 'Machine Learning Foundations',
    description:
      'Our core engineering track: supervised & unsupervised learning, feature engineering, optimisation, classical ML baselines, and neural network theory.',
  },
  {
    title: 'Applied Robotics & Edge ML',
    description:
      'Machine learning that runs in the physical world: embedded inference, computer vision, sensor fusion, and efficient models on constrained FET hardware.',
  },
  {
    title: 'Reliable & Interpretable ML',
    description:
      'Understanding how and why models behave: evaluation harnesses, robustness, interpretability, fairness, and privacy-preserving learning.',
  },
  {
    title: 'ML for Engineering & Healthcare',
    description:
      'Applying machine learning to real scientific bottlenecks: medical diagnostics, smart grids, predictive maintenance, and agricultural/industrial sensing.',
  },
];

export const JOURNAL_CLUB_ARCHIVE: JournalEntry[] = [
  {
    id: 'jc-01',
    title: 'Attention Is All You Need — Revisited at Scale',
    paper: 'Vaswani et al. (2017) & Modern KV-Cache Optimisations',
    date: 'Autumn 2026',
    presenter: 'FET Research Leads',
    summary:
      'Dissecting multi-head attention, positional encodings (RoPE), and why memory bandwidth dominates modern inference latency.',
  },
  {
    id: 'jc-02',
    title: 'Toy Models of Superposition & Mechanistic Interpretability',
    paper: 'Elhage et al. (Anthropic Interpretability)',
    date: 'Autumn 2026',
    presenter: 'Safety & Alignment Reading Group',
    summary:
      'How neural networks pack more features than dimensions using sparse representations, and how sparse autoencoders recover human-readable concepts.',
  },
  {
    id: 'jc-03',
    title: 'Denoising Diffusion Probabilistic Models',
    paper: 'Ho, Jain & Abbeel (2020)',
    date: 'Spring 2026',
    presenter: 'Generative Systems Track',
    summary:
      'Connecting score matching, Langevin dynamics, and iterative denoising for high-resolution image and molecular synthesis.',
  },
];

export const UPCOMING_EVENTS: ClubEvent[] = [
  {
    id: 'ev-1',
    title: 'Workshop: Build Your First RAG & Agent Pipeline',
    date: 'Thursday · 17:30 WAT',
    location: 'FET Engineering Lecture Hall B',
    track: 'Hands-on Workshop',
    description:
      'Bring your laptop. We will build a grounded document assistant using vector search, structured tool calling, and evaluation checks.',
  },
  {
    id: 'ev-2',
    title: 'FET HackAI 2026 Kickoff & Team Mixer',
    date: 'Saturday · 10:00 WAT',
    location: 'FET Innovation Hub',
    track: 'Hackathon',
    description:
      '48-hour student build sprint focused on real engineering, campus, and local infrastructure challenges with mentor office hours.',
  },
  {
    id: 'ev-3',
    title: 'Journal Club: Reliable Evaluations for Agentic Systems',
    date: 'Wednesday · 16:00 WAT',
    location: 'Seminar Room 204',
    track: 'Reading Group',
    description:
      'Open paper discussion on designing non-brittle benchmarks for multi-step software and robotics agents.',
  },
];

export const CORE_TEAM_SEED: CoreTeamMember[] = [
  {
    id: 'ct-1',
    name: 'Koumbo K. Ryann',
    role: 'Club Coordinator, Program Facilitator',
    department: 'FET Artificial Intelligence Club',
    initials: 'KR',
  },
  {
    id: 'ct-2',
    name: 'Oke Durkheim',
    role: 'Deputy Coordinator, Program Facilitator',
    department: 'FET Artificial Intelligence Club',
    initials: 'OD',
  },
  {
    id: 'ct-3',
    name: 'Grai Rudolf',
    role: 'Deputy Coordinator in charge of Research and Impact, Program Facilitator',
    department: 'FET Artificial Intelligence Club',
    initials: 'GR',
  },
  {
    id: 'ct-4',
    name: 'Che Emily',
    role: 'Partnership and External Relations Director, Program Facilitator',
    department: 'FET Artificial Intelligence Club',
    initials: 'CE',
  },
  {
    id: 'ct-5',
    name: 'Buame Emmanuel',
    role: 'Programs and Events Director, Program Facilitator',
    department: 'FET Artificial Intelligence Club',
    initials: 'BE',
  },
  {
    id: 'ct-6',
    name: 'Ferdinand Tanyi',
    role: 'Program Facilitator, Director of Digital Strategy',
    department: 'FET Artificial Intelligence Club',
    initials: 'FT',
  },
  {
    id: 'ct-7',
    name: 'Tousse David',
    role: 'General Secretary',
    department: 'FET Artificial Intelligence Club',
    initials: 'TD',
  },
];

export interface SessionSeed {
  id: string;
  title: string;
  dateLabel: string;
  location: string;
  qrToken: string;
  active: boolean;
  createdAt: string;
}

export const INITIAL_SESSIONS: SessionSeed[] = [
  {
    id: 'sess-1',
    title: 'Workshop: Intro to Machine Learning',
    dateLabel: 'Week 1 · Thursday 17:30',
    location: 'FET Lecture Hall B',
    qrToken: 'FET-ML-W1-4821',
    active: true,
    createdAt: '2026-11-05T17:30:00Z',
  },
  {
    id: 'sess-2',
    title: 'Lab: Build Your First RAG & Agent Pipeline',
    dateLabel: 'Week 2 · Thursday 17:30',
    location: 'FET Innovation Hub',
    qrToken: 'FET-RAG-W2-7394',
    active: true,
    createdAt: '2026-11-12T17:30:00Z',
  },
];

export const CLUB_PRINCIPLES: string[] = [
  'Never Build for Lethality',
  'Never Use AI to Impersonate a Human',
  'Defend Human Creativity',
  'Welcome Every Student',
  'Ask Anything, Help Anyone',
  'Build, Don’t Regurgitate',
  'Question the Hype',
  'No AI Slop',
];

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: 'why-engineering-students-should-build-evals-first',
    title: 'Why Engineering Students Should Build Evals Before Prompts',
    date: 'November 18, 2026',
    readTime: '5 min read',
    author: 'Nadia T.',
    role: 'Curriculum Lead, FET AI Club',
    excerpt:
      'Before tweaking another system prompt or swapping models, write twenty deterministic test cases that tell you whether your system actually works.',
    body: [
      'Most student AI projects start the same way: a sleek chat interface, a quick API key pasted into a script, and three cherry-picked examples that look impressive in a slide deck.',
      'The moment a peer tries a slightly unexpected input—a malformed table, an ambiguous unit conversion, or an edge-case sensor reading—the demo silently hallucinates. In engineering disciplines, silent failure is worse than crashing.',
      'At FET AI Club, our workshops invert the order. Before writing application logic, teams define a small evaluation suite: concrete inputs, expected invariants, and failure checks. Once your harness runs in under ten seconds, every model change or retrieval tweak becomes measurable engineering rather than guesswork.',
    ],
  },
  {
    slug: 'running-quantised-models-on-campus-laptops',
    title: 'Running Open-Weight Models Locally on Student Laptops',
    date: 'October 29, 2026',
    readTime: '6 min read',
    author: 'Daniel M.',
    role: 'Head of Infrastructure',
    excerpt:
      'A practical guide to 4-bit quantisation, KV-cache memory budgets, and getting crisp latency on 8 GB and 16 GB machines without cloud bills.',
    body: [
      'You do not need an H100 cluster to learn how transformer inference works. Understanding why an 8-billion-parameter model occupies roughly 16 GB in FP16—and ~4.5 GB under 4-bit quantisation—is one of the best hardware-meets-software lessons in modern AI.',
      'In our systems lab, we benchmark token throughput, prompt-processing prefill latency, and context-window RAM growth side-by-side on standard student laptops. The takeaway is liberating: small, well-prompted open models handle local code review, offline lab notes, and structured extraction reliably.',
    ],
  },
  {
    slug: 'inside-fet-research-labs-cohort',
    title: 'Inside Our First FET Research Labs Cohort',
    date: 'October 8, 2026',
    readTime: '4 min read',
    author: 'Samuel E.',
    role: 'Director of FET Research Labs',
    excerpt:
      'How interdisciplinary student squads across Computer, Electrical, and Biomedical Engineering turned curiosity into reproducible technical posters.',
    body: [
      'Research can feel intimidating when you only see polished conference PDFs. FET Research Labs breaks that barrier by pairing first- and second-year builders with senior project mentors over a structured ten-week sprint.',
      'Every team starts with a narrow, falsifiable question—from edge vision for solar panel fault detection to lightweight speech interfaces for low-resource campus tools—and presents working code and honest ablation results at the end-of-term showcase.',
    ],
  },
];

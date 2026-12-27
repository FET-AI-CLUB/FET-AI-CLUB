export type QuizGameMode = 'classic' | 'gold-quest' | 'crypto-hack';

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  timeLimitSeconds: number;
}

export interface QuizSet {
  id: string;
  title: string;
  topic: string;
  description: string;
  questions: QuizQuestion[];
}

export interface QuizModeInfo {
  id: QuizGameMode;
  name: string;
  currency: string;
  summary: string;
}

export const QUIZ_MODES: QuizModeInfo[] = [
  {
    id: 'classic',
    name: 'Classic',
    currency: 'pts',
    summary:
      'Pure speed and accuracy. Answer correctly in a row to build streak multipliers—no stealing or power-ups.',
  },
  {
    id: 'gold-quest',
    name: 'Gold Quest',
    currency: 'gold',
    summary:
      'Every correct answer opens 3 mystery chests. Find gold, double your stash, or swap & steal from rivals.',
  },
  {
    id: 'crypto-hack',
    name: 'Crypto Hack',
    currency: 'FET-Coin',
    summary:
      'Answer questions to mine FET-Coin, fortify your firewall, or launch hacks against leading players.',
  },
];

export const QUIZ_AVATARS = [
  { id: 'bot', icon: '🤖', label: 'Circuit' },
  { id: 'brain', icon: '🧠', label: 'Tensor' },
  { id: 'bolt', icon: '⚡', label: 'Spark' },
  { id: 'sat', icon: '🛰️', label: 'Orbital' },
  { id: 'crystal', icon: '🔮', label: 'Oracle' },
  { id: 'fox', icon: '🦊', label: 'Vixen' },
  { id: 'rocket', icon: '🚀', label: 'Launch' },
  { id: 'owl', icon: '🦉', label: 'Athena' },
];

export const INITIAL_QUIZ_SETS: QuizSet[] = [
  {
    id: 'qset-ml-foundations',
    title: 'ML & Regression Foundations',
    topic: 'Supervised Learning',
    description: 'Core concepts from Sessions 1 & 2: generalisation, gradient descent, and regularisation.',
    questions: [
      {
        id: 'q1',
        prompt: 'Why do we hold out a validation set instead of tuning hyperparameters on training accuracy?',
        options: [
          'To measure real generalisation and catch overfitting',
          'Because NumPy arrays cannot compute gradients on training sets',
          'To reduce matrix dimensions by half',
          'Because linear regression requires three datasets to converge',
        ],
        correctIndex: 0,
        explanation: 'Training accuracy can be artificially high when a model memorises noise.',
        timeLimitSeconds: 20,
      },
      {
        id: 'q2',
        prompt: 'In linear regression y_hat = Xw + b, what loss function is commonly minimised?',
        options: ['Cross-Entropy', 'Mean Squared Error (MSE)', 'Hinge Loss', 'Cosine Similarity'],
        correctIndex: 1,
        explanation: 'MSE penalises the average squared difference between predictions and targets.',
        timeLimitSeconds: 20,
      },
      {
        id: 'q3',
        prompt: 'Which regulariser drives redundant feature weights to exact zero?',
        options: ['L2 (Ridge)', 'L1 (Lasso)', 'BatchNorm', 'Dropout'],
        correctIndex: 1,
        explanation: 'The L1 penalty has sharp corners on coordinate axes, producing sparse weights.',
        timeLimitSeconds: 20,
      },
      {
        id: 'q4',
        prompt: 'What happens if the learning rate in Gradient Descent is set far too high?',
        options: [
          'The model converges instantaneously',
          'Weights overshoot the minimum and loss can diverge',
          'All weights become zero',
          'Validation accuracy automatically reaches 100%',
        ],
        correctIndex: 1,
        explanation: 'Large steps bounce across the valley walls and can blow up the loss.',
        timeLimitSeconds: 20,
      },
      {
        id: 'q5',
        prompt: 'High bias paired with low variance usually indicates:',
        options: ['Overfitting', 'Underfitting', 'Data leakage', 'Perfect calibration'],
        correctIndex: 1,
        explanation: 'Underfitting models are too simple to capture the true signal.',
        timeLimitSeconds: 15,
      },
      {
        id: 'q6',
        prompt: 'Which metric is best when predicting a rare defect that occurs in only 1% of samples?',
        options: [
          'Raw Accuracy',
          'Precision / Recall & F1-Score',
          'Mean Absolute Error',
          'Number of epochs',
        ],
        correctIndex: 1,
        explanation: 'A trivial all-negative classifier gets 99% accuracy while missing every defect.',
        timeLimitSeconds: 25,
      },
    ],
  },
  {
    id: 'qset-dl-transformers',
    title: 'Neural Networks & Transformers',
    topic: 'Deep Learning & LLMs',
    description: 'Activations, backpropagation, and scaled dot-product attention.',
    questions: [
      {
        id: 'd1',
        prompt: 'Stacking multiple linear layers with NO non-linear activation between them behaves like:',
        options: [
          'A recurrent neural network',
          'A single linear transformation',
          'A convolutional filter bank',
          'An infinite-depth tree',
        ],
        correctIndex: 1,
        explanation: 'Products of linear matrices collapse into one equivalent matrix.',
        timeLimitSeconds: 20,
      },
      {
        id: 'd2',
        prompt: 'Backpropagation computes parameter gradients efficiently using:',
        options: [
          'Monte Carlo sampling',
          'The chain rule via reverse-mode autodiff',
          'Finite-difference perturbations per weight',
          'Gaussian elimination',
        ],
        correctIndex: 1,
        explanation: 'Reverse-mode autodiff computes gradients for all weights in one backward pass.',
        timeLimitSeconds: 20,
      },
      {
        id: 'd3',
        prompt: 'In Attention(Q, K, V), why do we divide QK^T by sqrt(d_k)?',
        options: [
          'To keep dot-product variance near 1 so softmax gradients stay healthy',
          'To convert token IDs into integers',
          'To make the matrix symmetric',
          'To double the context window',
        ],
        correctIndex: 0,
        explanation: 'Large dot products saturate softmax into regions with near-zero gradients.',
        timeLimitSeconds: 25,
      },
      {
        id: 'd4',
        prompt: 'What does a causal attention mask prevent in decoder-only LLMs?',
        options: [
          'Tokens attending to future tokens during next-token prediction',
          'Overheating on mobile GPUs',
          'Using more than one attention head',
          'Layer normalisation from running',
        ],
        correctIndex: 0,
        explanation: 'Causal masking preserves autoregressive left-to-right generation.',
        timeLimitSeconds: 20,
      },
      {
        id: 'd5',
        prompt: 'Which optimiser decouples weight decay cleanly from adaptive moment estimates?',
        options: ['SGD', 'AdamW', 'K-Means', 'PCA'],
        correctIndex: 1,
        explanation: 'AdamW applies weight decay directly to parameters rather than inside momentum.',
        timeLimitSeconds: 20,
      },
    ],
  },
  {
    id: 'qset-ai-ethics',
    title: 'AI Safety, Evals & Engineering',
    topic: 'Reliable Systems',
    description: 'Evaluations, quantisation, and reliable ML engineering practices.',
    questions: [
      {
        id: 'e1',
        prompt: 'Why should engineering teams write an eval suite early when building LLM apps?',
        options: [
          'To measure changes objectively instead of relying on cherry-picked demos',
          'To make the UI animations run faster',
          'Because Python forbids prompts longer than 100 words without evals',
          'To replace version control',
        ],
        correctIndex: 0,
        explanation: 'Deterministic evals catch regressions whenever prompts or models change.',
        timeLimitSeconds: 20,
      },
      {
        id: 'e2',
        prompt: 'Roughly how much memory does an 8B parameter model need under 4-bit quantisation (weights only)?',
        options: ['~32 GB', '~16 GB', '~4–4.5 GB', '~512 KB'],
        correctIndex: 2,
        explanation: '8B × 0.5 bytes/param ≈ 4 GB plus minor quantisation scale overhead.',
        timeLimitSeconds: 25,
      },
      {
        id: 'e3',
        prompt: 'What is the most reliable way to catch silent regressions when tuning a machine learning pipeline?',
        options: [
          'Always hide model failures from users',
          'Track metrics on a fixed held-out evaluation set after every change',
          'Deploy first and evaluate next semester',
          'Prefer unverified demos over testing',
        ],
        correctIndex: 1,
        explanation: 'A fixed held-out evaluation suite makes model comparisons objective and repeatable.',
        timeLimitSeconds: 15,
      },
      {
        id: 'e4',
        prompt: 'What is the main advantage of Retrieval-Augmented Generation (RAG)?',
        options: [
          'Grounding model answers in verifiable up-to-date source documents',
          'Eliminating the need for tokenisation',
          'Training a brand-new LLM from scratch per query',
          'Compressing images into audio',
        ],
        correctIndex: 0,
        explanation: 'RAG retrieves relevant source context at query time, reducing hallucinations.',
        timeLimitSeconds: 20,
      },
    ],
  },
];

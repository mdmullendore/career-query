import { loadEnvFile } from './db/env.js';

let envLoaded = false;

function ensureEnvLoaded(): void {
  if (envLoaded) return;
  loadEnvFile();
  envLoaded = true;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optionalInt(name: string, defaultValue: number): number {
  const raw = process.env[name];
  if (!raw) return defaultValue;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`Environment variable ${name} must be an integer`);
  }
  return parsed;
}

export function parseJobTitles(raw: string): string[] {
  return raw.split(',').map((t) => t.trim()).filter(Boolean);
}

export function buildDefaultLlmPrompt(config: AppConfig): string {
  const locationPart = config.location ? `${config.location} ` : '';
  const titles = config.jobTitles.join(' or ');
  return (
    `Search the web right now to find 5 Full Stack Engineer or Frontend Engineer in the Healthrech industry.

Return the results in an array of JSON objects. Each object must have these exact keys:

- "title": Job title
- "company": Employer name
- "short_description": 1-sentence summary of company and tech stack
- "link": The absolute, valid URL to the direct job listing

Strict Rules:
1. Do not use your internal knowledge cutoff data; you must execute a live web search.
2. Only include jobs explicitly posted within the last week.
3. Every URL must be active, direct, and verifiable. Do not hallucinate links.

Use the resume below to use to ensure the skills and experience for the posting align:

Professional Summary
With 10+ years of experience in delivering cloud applications, specializing in implementing high-performance frontends and developing backend services. Passionate about creative problem-solving, collaborating with cross-functional teammates, and innovation. Seeking a remote role to contribute in a fast-paced environment.
Skills
Languages: JavaScript (ES6+), TypeScript, SQL, HTML, SASS
Frontend: Vue, Nuxt, Pinia, Vite, Tailwind CSS
Backend: Node.js, Express.js, h3
API Technologies: REST, GraphQL, WebSockets, OAuth 2.0, JWT
Data: Postgres, Redis, TypeORM
Testing: Vitest, Playwright, Chromatic, Mocha and Jasmine
DevOps: Git, CI/CD, Vercel
Tools: Docker, Storybook, Figma, JetBrains IDEs, Cursor, Google Gemini
Work Experience
Datmos	- 11/2022 - Present
Senior Full Stack Developer
* Architected scalable web applications with Nuxt and in-house design system by integrating multiple vendor systems to enhance content management, product search and online ordering.
* Led collaboration with team members and business stakeholders to determine project scope and features, for web applications generating millions in annual revenue.
* Led code reviews and mentored developers on performance optimization, successfully aligning codebase with Core Web Vitals standards through constructive, growth-oriented feedback.
Thought Industries  - 05/2022 - 10/2022
Software Application Engineer
* Migrated a large-scale learning platform’s dashboard UI from Ember to React while implementing a new UI design and data model for a multi-tenant SaaS product serving thousands of users.
* Actively engaged in Agile practices by working with cross-functional teammates in discovery and planning sessions to create engineering tickets to streamline sprint execution.
* Enhanced platform’s web accessibility with semantic HTML to meet WCAG 2.1 standards within 4 months, while maintaining an inclusive, user-centered experience across devices.
Datmos  - 06/2019 - 05/2022
Full Stack Developer
* Built and maintained award-winning large-scale headless storefronts for globally recognized brands, integrating headless CMS platforms and e-commerce APIs.
* Engineered Node.js data pipelines utilizing enterprise APIs to accelerate complex dataset migrations by 5x.
* Implemented JavaScript Checkout SDKs to optimize conversion funnels, payment flows, and overall checkout experience by over 120% within 12 months.
Wonderful Union  - 11/2016 - 06/2019
Front End Developer
* Developed and optimized custom themes powering thousands of fan engagement websites, focusing on performance, user experience, and scalable component architecture across a multi-site infrastructure.
* Optimized multi-site infrastructure reliability by increasing frontend test coverage to 85%.
JLM Energy  - 06/2015 - 11/2016
Software Engineer
* Worked independently to develop an iOS and Android mobile application used by Arizona residents to monitor real-time energy consumption and track electricity costs per kWh.
* Implemented REST API services hosted on AWS that delivered real-time data to thousands of mobile application users, supporting core functionality and data-driven user experiences.
Projects
BigCommerce Headless Award (2021)
Site build: Black Diamond Equipment
* Implemented custom integration with Black Diamond Equipment’s proprietary pro program API.
BigCommerce Headless Award (2020)
Site build: Yeti Cycles
* Architected custom OAuth 2.0 integration with Salesforce for B2B users.
Education
Southern New Hampshire University (2018)
Master of Science in Information Technology
Concentration: Software Application Development
San Francisco State University (2012)
Bachelor of Arts in Industrial Arts
Certificates
Meta (2025)
Meta Front-End Developer Professional Certificate
Apollo (2025)
Apollo Graph Developer - Professional Certification
`
  );
}

export interface AppConfig {
  industry: string;
  jobTitles: string[];
  location: string | null;
  databaseUrl: string;
  resendApiKey: string;
  notificationEmail: string;
  resendFromEmail: string;
  cronSecret: string;
  maxCompaniesPerRun: number;
  notificationCooldownDays: number;
  geminiApiKey: string;
  geminiModel: string;
  geminiPrompt: string | null;
}

export function loadConfig(): AppConfig {
  ensureEnvLoaded();
  const jobTitlesRaw = requireEnv('JOB_TITLES');
  const jobTitles = parseJobTitles(jobTitlesRaw);

  if (jobTitles.length === 0) {
    throw new Error('JOB_TITLES must contain at least one title');
  }

  const location = process.env.LOCATION?.trim() || null;

  return {
    industry: requireEnv('INDUSTRY'),
    jobTitles,
    location,
    databaseUrl: requireEnv('DATABASE_URL'),
    resendApiKey: requireEnv('RESEND_API_KEY'),
    notificationEmail: requireEnv('NOTIFICATION_EMAIL'),
    resendFromEmail: requireEnv('RESEND_FROM_EMAIL'),
    cronSecret: requireEnv('CRON_SECRET'),
    maxCompaniesPerRun: optionalInt('MAX_COMPANIES_PER_RUN', 15),
    notificationCooldownDays: optionalInt('NOTIFICATION_COOLDOWN_DAYS', 30),
    geminiApiKey: requireEnv('GEMINI_API_KEY'),
    geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-flash-latest',
    geminiPrompt: process.env.GEMINI_PROMPT?.trim() || null,
  };
}

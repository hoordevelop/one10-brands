import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, AdminRole } from '@prisma/client';

const prisma = new PrismaClient();

export const ONE10_SERVICES = [
  {
    slug: 'digital-marketing',
    displayOrder: 1,
    title: 'Digital Marketing',
    subtitle: 'Full-funnel commercial marketing connecting awareness, demand, and conversion.',
    intro:
      'A unified digital marketing plan built around measurable commercial outcomes — aligning channel mix, messaging, offers, and conversion tracking under one team.',
    covers: [
      'Growth campaigns',
      'Acquisition strategy',
      'Brand awareness',
      'Offer and message',
    ],
    processSteps: [
      { title: 'Audit & Positioning', description: 'Review current channels, offers, funnel friction, and unit economics.' },
      { title: 'Channel Blueprint', description: 'Select the right paid, organic, and retention channels for your market.' },
      { title: 'Execution & Reporting', description: 'Launch, optimize weekly, and report against commercial KPIs.' },
    ],
    fitCriteria: [
      'Businesses ready to coordinate multiple digital channels under one growth plan.',
      'Teams tired of disconnected freelancers and vanity metrics.',
      'Brands launching a new market, product, or service line.',
    ],
    relatedSlugs: ['meta-ads', 'google-ads'],
    pricingNote: 'Custom scoped based on channels, ad spend, and deliverables.',
    isFeatured: true,
    isActive: true,
  },
  {
    slug: 'meta-ads',
    displayOrder: 2,
    title: 'Meta Ads',
    subtitle: 'Paid social on Facebook and Instagram aimed at a lead, sale, or booking.',
    intro:
      'Structured Meta advertising campaigns combining sharp creative angles, clean pixel/CAPI tracking, audience testing, and disciplined budget scaling.',
    covers: [
      'Lead generation',
      'Sales campaigns',
      'Targeting',
      'Retargeting',
      'Optimization',
    ],
    processSteps: [
      { title: 'Tracking & Offer Setup', description: 'Verify Meta Pixel, Conversion API, and lead/purchase event quality.' },
      { title: 'Creative & Audience Testing', description: 'Test hooks, visuals, and audience segments systematically.' },
      { title: 'Scaling & Retargeting', description: 'Shift spend toward profitable ad sets and recover warm prospects.' },
    ],
    fitCriteria: [
      'Service businesses and e-commerce brands needing predictable daily leads or orders.',
      'Accounts with wasted ad spend due to weak creative testing or broken tracking.',
      'Teams wanting transparent cost-per-lead and ROAS reporting.',
    ],
    relatedSlugs: ['google-ads', 'lead-generation'],
    pricingNote: 'Management fee plus direct ad spend billed to your Meta account.',
    isFeatured: true,
    isActive: true,
  },
  {
    slug: 'google-ads',
    displayOrder: 3,
    title: 'Google Ads',
    subtitle: 'Paid search and reach managed as one acquisition account.',
    intro:
      'Capture high-intent search demand and expand reach across Search, Display, and YouTube with tight keyword control, negative lists, and conversion-focused landing paths.',
    covers: [
      'Search',
      'Display and YouTube',
      'Remarketing',
      'PPC management',
      'Conversion optimization',
    ],
    processSteps: [
      { title: 'Intent & Keyword Architecture', description: 'Map commercial search terms, match types, and negative keywords.' },
      { title: 'Ad Copy & Conversion Tracking', description: 'Deploy high-relevance ads tied to real calls, forms, and sales.' },
      { title: 'Bid & Landing Page Refinement', description: 'Continuously prune wasted clicks and improve conversion rates.' },
    ],
    fitCriteria: [
      'Businesses whose buyers actively search Google when ready to purchase.',
      'Companies looking to cut irrelevant search spend and raise lead quality.',
      'Brands pairing search capture with YouTube/Display remarketing.',
    ],
    relatedSlugs: ['seo', 'meta-ads'],
    pricingNote: 'Scoped by account complexity, regions, and monthly ad volume.',
    isFeatured: true,
    isActive: true,
  },
  {
    slug: 'whatsapp-marketing',
    displayOrder: 4,
    title: 'WhatsApp Marketing',
    subtitle: 'Opt-in business messaging and lead capture using official WhatsApp Business tools.',
    intro:
      'Turn WhatsApp into a compliant, high-converting customer communication and follow-up channel using official WhatsApp Business API workflows, broadcasts, and CRM connections.',
    covers: [
      'Campaigns',
      'Business messaging',
      'Lead generation',
      'Engagement',
      'Automation and integrations',
    ],
    processSteps: [
      { title: 'Compliance & Opt-In Flow', description: 'Set up official WhatsApp Business tools and clean opt-in entry points.' },
      { title: 'Automated Sequences', description: 'Design instant lead response, qualification, and follow-up journeys.' },
      { title: 'Campaigns & CRM Sync', description: 'Run targeted broadcasts and sync conversations to your sales pipeline.' },
    ],
    fitCriteria: [
      'Businesses in WhatsApp-first markets where customers prefer direct chat.',
      'Sales teams losing leads due to slow manual WhatsApp replies.',
      'Brands wanting structured re-engagement without spam.',
    ],
    relatedSlugs: ['crm-development', 'email-marketing'],
    pricingNote: 'Custom setup plus optional monthly campaign and automation management.',
    isFeatured: true,
    isActive: true,
  },
  {
    slug: 'email-marketing',
    displayOrder: 5,
    title: 'Email Marketing',
    subtitle: 'Targeted campaigns and nurture flows for consented lists.',
    intro:
      'Build reliable owned-audience revenue through clean deliverability, segmented campaigns, automated onboarding and nurture sequences, and clear attribution.',
    covers: [
      'Campaigns',
      'Audience research',
      'List management',
      'Automation',
      'Reporting',
    ],
    processSteps: [
      { title: 'Deliverability & List Hygiene', description: 'Configure SPF/DKIM/DMARC and segment active vs. dormant subscribers.' },
      { title: 'Lifecycle Flows', description: 'Build welcome, nurture, win-back, and post-inquiry email automations.' },
      { title: 'Campaign Calendar & Testing', description: 'Run consistent campaigns with subject-line and offer testing.' },
    ],
    fitCriteria: [
      'Businesses sitting on customer or lead lists that are under-monetized.',
      'B2B and e-commerce brands wanting repeatable retention revenue.',
      'Teams needing clean deliverability and structured automation.',
    ],
    relatedSlugs: ['whatsapp-marketing', 'crm-development'],
    pricingNote: 'Available as one-time automation build or ongoing monthly management.',
    isFeatured: false,
    isActive: true,
  },
  {
    slug: 'website-development',
    displayOrder: 6,
    title: 'Website Development',
    subtitle: 'Custom and business websites engineered for clarity, mobile performance, and team editing.',
    intro:
      'Fast, conversion-ready websites and web applications built with modern architecture — designed to represent your brand cleanly and convert visitors into inquiries or orders.',
    covers: [
      'Business and corporate sites',
      'Landing pages',
      'E-commerce',
      'Agency and custom builds',
      'Care',
    ],
    processSteps: [
      { title: 'Structure & Wireframes', description: 'Define information hierarchy, conversion paths, and technical requirements.' },
      { title: 'Design & Engineering', description: 'Build responsive, fast, SEO-ready pages with CMS and API integrations.' },
      { title: 'QA, Launch & Care', description: 'Verify speed, forms, analytics, security, and ongoing maintenance.' },
    ],
    fitCriteria: [
      'Companies whose current website feels slow, dated, or fails to convert traffic.',
      'Brands launching high-converting landing pages for paid ad campaigns.',
      'Businesses needing custom integrations, forms, or dynamic admin control.',
    ],
    relatedSlugs: ['seo', 'branding-design'],
    pricingNote: 'Fixed project scope after discovery call and requirements review.',
    isFeatured: false,
    isActive: true,
  },
  {
    slug: 'seo',
    displayOrder: 7,
    title: 'SEO',
    subtitle: 'Technical, on-page, and off-page search visibility built for long-term demand.',
    intro:
      'Honest, methodical search engine optimization focused on crawlability, site performance, search-intent content architecture, and authority — with zero fake ranking guarantees.',
    covers: [
      'Technical SEO',
      'On-page',
      'Keywords',
      'Off-page',
      'Site optimization',
    ],
    processSteps: [
      { title: 'Technical & Content Audit', description: 'Fix indexing, Core Web Vitals, schema markup, and internal linking.' },
      { title: 'Keyword & Page Strategy', description: 'Align service pages and content hubs with real commercial search intent.' },
      { title: 'Authority & Measurement', description: 'Track Search Console impressions, qualified clicks, and organic leads.' },
    ],
    fitCriteria: [
      'Businesses investing in compounding organic acquisition over 6–12+ months.',
      'Websites with technical debt, weak structure, or low search visibility.',
      'Teams that prefer transparent Search Console reporting over empty promises.',
    ],
    relatedSlugs: ['website-development', 'google-ads'],
    pricingNote: 'Monthly retainer or standalone technical audit & implementation.',
    isFeatured: false,
    isActive: true,
  },
  {
    slug: 'crm-development',
    displayOrder: 8,
    title: 'CRM Development',
    subtitle: 'Custom CRM workflows shaped around your real sales process.',
    intro:
      'Eliminate spreadsheet chaos and missed follow-ups with custom CRM pipelines, lead routing, dashboards, and automated connections between your website, ads, WhatsApp, and email.',
    covers: [
      'Custom CRM',
      'Leads and customers',
      'Dashboards',
      'Workflow automation',
      'Connections',
    ],
    processSteps: [
      { title: 'Sales Process Mapping', description: 'Document lead sources, qualification stages, handoffs, and reporting needs.' },
      { title: 'Build & Integrations', description: 'Implement pipelines, web forms, WhatsApp/email sync, and role permissions.' },
      { title: 'Team Onboarding', description: 'Train staff and refine dashboards based on live pipeline activity.' },
    ],
    fitCriteria: [
      'Sales teams tracking leads across scattered WhatsApp chats and spreadsheets.',
      'Growing businesses needing visibility into lead response times and close rates.',
      'Organizations wanting custom API integrations across marketing and operations.',
    ],
    relatedSlugs: ['whatsapp-marketing', 'lead-generation'],
    pricingNote: 'Custom scoped based on integrations, user roles, and automation depth.',
    isFeatured: false,
    isActive: true,
  },
  {
    slug: 'lead-generation',
    displayOrder: 9,
    title: 'Lead Generation',
    subtitle: 'Audience-defined B2B and B2C acquisition programs with qualification before sales handoff.',
    intro:
      'End-to-end lead acquisition systems combining targeting, compelling offers, conversion funnels, and pre-qualification so your sales team speaks to real decision-makers.',
    covers: [
      'B2B',
      'B2C',
      'Audience research',
      'Strategy',
      'Acquisition',
    ],
    processSteps: [
      { title: 'ICP & Offer Definition', description: 'Clarify ideal customer profile, pain points, and high-response lead magnets.' },
      { title: 'Multi-Channel Capture', description: 'Deploy paid, outbound, and landing-page capture with qualification steps.' },
      { title: 'Pipeline Feedback Loop', description: 'Optimize targeting based on closed-won lead quality, not just lead volume.' },
    ],
    fitCriteria: [
      'B2B and high-ticket B2C companies needing consistent qualified sales conversations.',
      'Teams receiving low-intent inquiries that waste sales rep time.',
      'Businesses scaling into new regions or verticals.',
    ],
    relatedSlugs: ['meta-ads', 'crm-development'],
    pricingNote: 'Scoped by target market, channel mix, and qualification workflow.',
    isFeatured: false,
    isActive: true,
  },
  {
    slug: 'branding-design',
    displayOrder: 10,
    title: 'Branding & Creative Design',
    subtitle: 'Visual identity systems and reusable campaign and sales graphics.',
    intro:
      'Distinctive, cohesive visual identities and practical design assets built to perform across websites, ad creatives, social feeds, proposals, and physical brand touchpoints.',
    covers: [
      'Identity',
      'Logo',
      'Social creatives',
      'Posters and campaigns',
      'Business graphics',
    ],
    processSteps: [
      { title: 'Brand Discovery', description: 'Align on positioning, audience perception, tone, and visual direction.' },
      { title: 'Identity & System Design', description: 'Craft logo, typography, color palette, and reusable layout rules.' },
      { title: 'Asset Rollout', description: 'Deliver production files for web, social media, ads, and print.' },
    ],
    fitCriteria: [
      'New ventures building a credible, memorable market presence from day one.',
      'Established businesses whose visual identity no longer matches their quality.',
      'Marketing teams needing consistent high-converting campaign creatives.',
    ],
    relatedSlugs: ['website-development', 'social-media'],
    pricingNote: 'Fixed project packages or ongoing creative retainer.',
    isFeatured: false,
    isActive: true,
  },
  {
    slug: 'social-media',
    displayOrder: 11,
    title: 'Social Media Management',
    subtitle: 'Strategic social account planning, publishing, and community engagement.',
    intro:
      'Consistent, brand-aligned social presence designed to build trust, support paid campaigns, and engage your audience with substance rather than filler posts.',
    covers: [
      'Strategy',
      'Content planning',
      'Account management',
      'Engagement',
      'Reporting',
    ],
    processSteps: [
      { title: 'Content Pillars & Voice', description: 'Establish themes, visual standards, and posting cadence per platform.' },
      { title: 'Production & Publishing', description: 'Create, approve, and schedule graphics, copy, and short-form assets.' },
      { title: 'Community & Insights', description: 'Manage engagement and refine content around audience response.' },
    ],
    fitCriteria: [
      'Brands needing an active, credible social presence without hiring in-house.',
      'Businesses running paid ads whose profiles need strong social proof.',
      'Founders who want structured monthly approval and clean reporting.',
    ],
    relatedSlugs: ['branding-design', 'meta-ads'],
    pricingNote: 'Monthly retainer based on platforms and content volume.',
    isFeatured: false,
    isActive: true,
  },
  {
    slug: 'digital-growth',
    displayOrder: 12,
    title: 'Digital Growth Solutions',
    subtitle: 'Senior consulting for demand generation, conversion paths, and internal revenue systems.',
    intro:
      'Hands-on digital growth advisory for leadership teams navigating transformation, conversion bottlenecks, channel prioritization, and commercial system architecture.',
    covers: [
      'Growth strategy',
      'Conversion optimization',
      'Consulting',
      'Digital transformation',
      'Priorities',
    ],
    processSteps: [
      { title: 'Commercial Diagnostic', description: 'Pinpoint the highest-leverage bottlenecks across traffic, conversion, and retention.' },
      { title: '90-Day Priority Roadmap', description: 'Sequence initiatives by revenue impact, effort, and team capacity.' },
      { title: 'Execution Oversight', description: 'Guide internal teams or external vendors and review progress bi-weekly.' },
    ],
    fitCriteria: [
      'Founders and executives wanting a senior strategic partner before scaling spend.',
      'Businesses experiencing flat growth despite active marketing spend.',
      'Organizations modernizing their digital stack, CRM, and AI automation.',
    ],
    relatedSlugs: ['digital-marketing', 'crm-development'],
    pricingNote: 'Advisory retainer or fixed-scope diagnostic engagement.',
    isFeatured: false,
    isActive: true,
  },
];

export const ONE10_FAQS = [
  {
    question: 'Do you publish fixed pricing or rate cards?',
    answer:
      'There is no public rate card because every scope depends on your market, channels, and goals. Share your requirements through our contact or quote request form and we will prepare a clear, tailored proposal.',
    category: 'pricing',
    displayOrder: 1,
    showOnHome: true,
    isPublished: true,
  },
  {
    question: 'What happens after I submit an inquiry or quote request?',
    answer:
      'We review your business details, selected services, and objectives, then reply directly via WhatsApp or email to clarify scope or schedule a short discovery call.',
    category: 'process',
    displayOrder: 2,
    showOnHome: true,
    isPublished: true,
  },
  {
    question: 'Can we engage One10 for a single service or a full growth stack?',
    answer:
      'Both. Some clients start with a focused engagement like Meta Ads, Website Development, or WhatsApp Marketing, while others brief us once across paid media, web, CRM, and retention.',
    category: 'services',
    displayOrder: 3,
    showOnHome: true,
    isPublished: true,
  },
  {
    question: 'Do you guarantee #1 Google rankings or specific ad ROAS?',
    answer:
      'No ethical agency can guarantee search engine rankings or platform auction outcomes. We commit to transparent strategy, clean technical execution, honest reporting, and continuous optimization.',
    category: 'process',
    displayOrder: 4,
    showOnHome: true,
    isPublished: true,
  },
  {
    question: 'Who owns the ad accounts, website code, and data?',
    answer:
      'You retain full ownership of your domain, website codebase, ad accounts, CRM data, and customer lists at all times.',
    category: 'ownership',
    displayOrder: 5,
    showOnHome: false,
    isPublished: true,
  },
  {
    question: 'How fast can we get started once a scope is agreed?',
    answer:
      'Onboarding typically begins within 2 to 5 business days of scope approval, starting with access verification, tracking checks, and a clear execution plan.',
    category: 'process',
    displayOrder: 6,
    showOnHome: false,
    isPublished: true,
  },
];

export const ONE10_SITE_SETTINGS = [
  {
    key: 'brand',
    group: 'brand',
    description: 'Core brand identity for One10 Brands Marketing (tackle.fit)',
    value: {
      name: 'One10 Brands Marketing',
      shortName: 'One10',
      tagline: 'Digital Growth Partner',
      headline: 'WE BUILD BRANDS. WE CREATE GROWTH.',
      domain: 'https://tackle.fit',
      theme: {
        background: '#090909',
        accent: '#d71920',
        mutedText: '#a1a1a1',
        text: '#ffffff',
      },
    },
  },
  {
    key: 'contact',
    group: 'contact',
    description: 'Public contact channels',
    value: {
      email: 'one10brandsmarketing@gmail.com',
      whatsappNumber: '+97471921751',
      whatsappUrl: 'https://wa.me/97471921751',
      socialProfilesConnected: false,
      socialLinks: {
        instagram: '',
        facebook: '',
        linkedin: '',
        youtube: '',
      },
    },
  },
  {
    key: 'process',
    group: 'content',
    description: 'Five-stage One10 agency process shown on homepage',
    value: [
      { step: '01', title: 'Understanding Your Business', description: 'Commercial goals, offer economics, audience, and current funnel review.' },
      { step: '02', title: 'Research & Strategy', description: 'Channel mix, positioning, keyword/audience research, and clear KPIs.' },
      { step: '03', title: 'Planning & Execution', description: 'Tracking setup, creative/web build, and structured campaign rollout.' },
      { step: '04', title: 'Campaign Optimization', description: 'Weekly testing, budget reallocation, and conversion rate improvements.' },
      { step: '05', title: 'Performance Reporting', description: 'Plain commercial reporting tied to real leads, sales, and growth.' },
    ],
  },
  {
    key: 'why_one10',
    group: 'content',
    description: 'Six value-proposition cards shown on the homepage',
    value: [
      { title: 'A professional standard', description: 'Clean systems, clear accountability, and structured delivery without agency fluff.' },
      { title: 'Strategies written for the business', description: 'Every plan starts with your margins, sales cycle, and market — never copy-paste templates.' },
      { title: 'Decisions from evidence', description: 'Tracking, attribution, and real commercial metrics guide what gets scaled or cut.' },
      { title: 'Several disciplines, one team', description: 'Ads, web development, CRM, email, WhatsApp, and SEO working together instead of in silos.' },
      { title: 'Built toward growth', description: 'Systems engineered to compound leads, pipeline efficiency, and brand authority.' },
      { title: 'Plain communication', description: 'Direct updates, honest numbers, and clear next steps every week.' },
    ],
  },
  {
    key: 'website_controls',
    group: 'controls',
    description: 'Global website toggles, hero banner, announcement bar, navigation, and tracking IDs',
    value: {
      maintenanceMode: false,
      maintenanceMessage: 'We are currently updating tackle.fit. Reach us on WhatsApp at +97471921751.',
      announcementBar: {
        enabled: false,
        text: '',
        ctaLabel: 'Get Started',
        ctaHref: '/contact',
      },
      hero: {
        eyebrow: 'DIGITAL GROWTH PARTNER',
        headline: 'WE BUILD BRANDS. WE CREATE GROWTH.',
        subtitle:
          'Performance marketing, web development, CRM automation, and growth systems built by one focused team.',
        primaryCtaLabel: 'Explore Our Services',
        primaryCtaHref: '/services',
        secondaryCtaLabel: 'Let’s Talk',
        secondaryCtaHref: '/contact',
      },
      sections: {
        showHero: true,
        showServices: true,
        showWhyOne10: true,
        showProcess: true,
        showPortfolio: true,
        showTestimonials: false,
        showFaq: true,
        showQuoteCta: true,
      },
      seo: {
        defaultTitle: 'One10 Brands Marketing | Digital Growth Partner',
        defaultDescription:
          'Full-funnel digital marketing, Meta Ads, Google Ads, WhatsApp & Email Marketing, Website Development, SEO, and CRM solutions.',
        ogImageUrl: '',
      },
      analytics: {
        googleAnalyticsId: '',
        googleTagManagerId: '',
        metaPixelId: '',
      },
    },
  },
  {
    key: 'haider_config',
    group: 'ai',
    description: 'HAIDER AI Agent persona and operating guidelines',
    value: {
      name: 'HAIDER',
      role: 'Digital Growth Assistant for One10 Brands Marketing (tackle.fit)',
      supportedLanguages: ['English', 'Urdu', 'Roman Urdu', 'Arabic'],
      greeting:
        'Assalam-o-Alaikum! Main HAIDER hoon, One10 Brands Marketing (tackle.fit) ka AI assistant. Main aapki digital marketing, ads, website development, ya quote request mein kaise madad kar sakta hoon?',
      pricingPolicy:
        'Never invent fixed prices or guaranteed rankings. Explain that pricing is custom-scoped and invite the visitor to submit a quote request or share their name, business, email, WhatsApp, and needed service.',
    },
  },
];

export const ONE10_PAGES = [
  {
    slug: 'about',
    title: 'About One10 Brands Marketing',
    eyebrow: 'ABOUT ONE10',
    subtitle: 'A digital growth partner built to operate as one integrated commercial team.',
    body: 'One10 Brands Marketing partners with ambitious businesses across paid acquisition, web engineering, WhatsApp & email retention, CRM systems, and brand design. Rather than splitting strategy across disconnected vendors, we align every channel around measurable pipeline and revenue outcomes.',
    metaTitle: 'About · One10 Brands Marketing',
    metaDescription: 'Learn how One10 Brands Marketing builds measurable digital growth systems.',
    isPublished: true,
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    eyebrow: 'LEGAL',
    subtitle: 'How One10 Brands Marketing handles inquiry, quote, and website data.',
    body: 'We collect only the information you submit through our contact forms, quote requests, or support channels (such as your name, business name, email, WhatsApp number, and project details) to respond to your request and deliver requested services. IP addresses are stored only in short-term hashed form for anti-spam protection. We never sell customer data.',
    metaTitle: 'Privacy Policy · One10 Brands Marketing',
    metaDescription: 'Privacy practices for One10 Brands Marketing (tackle.fit).',
    isPublished: true,
  },
  {
    slug: 'terms',
    title: 'Terms of Service',
    eyebrow: 'LEGAL',
    subtitle: 'Terms governing use of tackle.fit and One10 Brands Marketing engagements.',
    body: 'Information published on tackle.fit is for general informational purposes and does not constitute a binding price quote. Project scopes, deliverables, timelines, and fees are finalized in written proposals signed by both parties. Clients retain full ownership of their domains, ad accounts, codebases, and business data upon settlement.',
    metaTitle: 'Terms · One10 Brands Marketing',
    metaDescription: 'Terms of service for One10 Brands Marketing (tackle.fit).',
    isPublished: true,
  },
];

export async function runSeed(client: PrismaClient = prisma) {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@tackle.fit').trim().toLowerCase();
  const configuredPassword = process.env.ADMIN_PASSWORD?.trim() ?? '';
  if (process.env.NODE_ENV === 'production') {
    if (configuredPassword.length < 16 || configuredPassword.toLowerCase().includes('changeme')) {
      throw new Error('Set ADMIN_PASSWORD in the host environment before seeding production.');
    }
  }
  const adminPassword = configuredPassword || 'ChangeMe@One10!2026';
  const adminName = process.env.ADMIN_NAME || 'One10 Admin';

  const existingAdmin = await client.adminUser.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await client.adminUser.create({
      data: {
        email: adminEmail,
        passwordHash,
        name: adminName,
        role: AdminRole.SUPER_ADMIN,
        isActive: true,
      },
    });
  }

  for (const service of ONE10_SERVICES) {
    await client.service.upsert({
      where: { slug: service.slug },
      update: {},
      create: service,
    });
  }

  const faqCount = await client.faq.count();
  if (faqCount === 0) {
    await client.faq.createMany({ data: ONE10_FAQS });
  }

  for (const setting of ONE10_SITE_SETTINGS) {
    await client.siteSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  for (const page of ONE10_PAGES) {
    await client.pageContent.upsert({
      where: { slug: page.slug },
      update: {},
      create: page,
    });
  }
}

if (require.main === module) {
  runSeed()
    .then(() => {
      console.log('Seed completed successfully (Admin, 12 One10 Services, FAQs, Site Settings).');
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

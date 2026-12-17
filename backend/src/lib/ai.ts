import { getEnv } from '../config/env';
import { prisma } from './prisma';

export type ResolvedAiProvider = 'openai' | 'gemini' | 'groq';

export interface AiProviderStatus {
  configuredMode: 'auto' | ResolvedAiProvider;
  activeProvider: ResolvedAiProvider | null;
  activeModel: string | null;
  providers: {
    openai: { configured: boolean; model: string };
    gemini: { configured: boolean; model: string };
    groq: { configured: boolean; model: string };
  };
}

export function getAiStatus(): AiProviderStatus {
  const env = getEnv();
  const providers = {
    openai: { configured: Boolean(env.OPENAI_API_KEY), model: env.OPENAI_MODEL },
    gemini: { configured: Boolean(env.GEMINI_API_KEY), model: env.GEMINI_MODEL },
    groq: { configured: Boolean(env.GROQ_API_KEY), model: env.GROQ_MODEL },
  };

  let activeProvider: ResolvedAiProvider | null = null;
  if (env.AI_PROVIDER === 'auto') {
    if (providers.openai.configured) activeProvider = 'openai';
    else if (providers.gemini.configured) activeProvider = 'gemini';
    else if (providers.groq.configured) activeProvider = 'groq';
  } else if (providers[env.AI_PROVIDER].configured) {
    activeProvider = env.AI_PROVIDER;
  }

  return {
    configuredMode: env.AI_PROVIDER,
    activeProvider,
    activeModel: activeProvider ? providers[activeProvider].model : null,
    providers,
  };
}

export async function buildHaiderBusinessContext() {
  const [services, faqs, portfolio, settings] = await Promise.all([
    prisma.service.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: 'asc' },
      select: {
        slug: true,
        displayOrder: true,
        title: true,
        subtitle: true,
        intro: true,
        covers: true,
        processSteps: true,
        fitCriteria: true,
        relatedSlugs: true,
        startingPrice: true,
        pricingNote: true,
        isFeatured: true,
      },
    }),
    prisma.faq.findMany({
      where: { isPublished: true },
      orderBy: { displayOrder: 'asc' },
      select: {
        id: true,
        question: true,
        answer: true,
        category: true,
        showOnHome: true,
      },
    }),
    prisma.portfolioItem.findMany({
      where: { isPublished: true },
      orderBy: { displayOrder: 'asc' },
      select: {
        slug: true,
        title: true,
        clientName: true,
        industry: true,
        serviceSlugs: true,
        summary: true,
        results: true,
        projectUrl: true,
      },
    }),
    prisma.siteSetting.findMany(),
  ]);

  const settingsMap: Record<string, unknown> = {};
  for (const s of settings) {
    settingsMap[s.key] = s.value;
  }

  return {
    generatedAt: new Date().toISOString(),
    brand: settingsMap.brand ?? null,
    contact: settingsMap.contact ?? null,
    process: settingsMap.process ?? null,
    haiderConfig: settingsMap.haider_config ?? null,
    services,
    faqs,
    portfolio,
  };
}

function buildSystemPrompt(context: Awaited<ReturnType<typeof buildHaiderBusinessContext>>, languageHint?: string): string {
  const serviceLines = context.services
    .map(
      (s) =>
        `- ${s.title} (slug: ${s.slug}): ${s.subtitle} Covers: ${s.covers.join(', ')}.${
          s.startingPrice ? ` Starting price: ${s.startingPrice}.` : ''
        }${s.pricingNote ? ` Note: ${s.pricingNote}` : ''}`
    )
    .join('\n');

  const faqLines = context.faqs
    .map((f) => `Q: ${f.question}\nA: ${f.answer}`)
    .join('\n\n');

  const portfolioLines =
    context.portfolio.length > 0
      ? context.portfolio
          .map(
            (p) =>
              `- ${p.title}${p.industry ? ` (${p.industry})` : ''}: ${p.summary}${
                p.results.length ? ` Results: ${p.results.join('; ')}` : ''
              }`
          )
          .join('\n')
      : 'No published case studies yet; do not invent client claims.';

  const contact = (context.contact as Record<string, unknown> | null) ?? {};
  const haiderCfg = (context.haiderConfig as Record<string, unknown> | null) ?? {};

  return [
    `You are HAIDER, the official AI growth assistant for One10 Brands Marketing (https://tackle.fit).`,
    `Language support: Reply naturally in the user's language (English, Urdu, Roman Urdu, or Arabic).${
      languageHint && languageHint !== 'auto' ? ` Preferred language hint: ${languageHint}.` : ''
    }`,
    `Be concise, accurate, consultative, and helpful. Never fabricate services, client names, or guaranteed SEO/ad results.`,
    typeof haiderCfg.pricingPolicy === 'string'
      ? `Pricing policy: ${haiderCfg.pricingPolicy}`
      : 'Pricing is custom scoped. Invite prospects to share their name, business name, email, WhatsApp number, needed service, and brief goals so the One10 team can prepare a custom quote.',
    `\nDirect Contact Channels:`,
    `- Email: ${String(contact.email ?? 'one10brandsmarketing@gmail.com')}`,
    `- WhatsApp: ${String(contact.whatsappNumber ?? '+97471921751')}`,
    `\nLive Services Offered (${context.services.length}):`,
    serviceLines,
    `\nPublished Portfolio:`,
    portfolioLines,
    `\nFrequently Asked Questions:`,
    faqLines,
  ].join('\n');
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiChatResult {
  reply: string;
  provider: ResolvedAiProvider;
  model: string;
}

export async function generateHaiderReply(params: {
  history: ChatTurn[];
  message: string;
  language?: string;
}): Promise<AiChatResult> {
  const status = getAiStatus();
  if (!status.activeProvider || !status.activeModel) {
    const err = new Error(
      'No AI provider key is configured. Set OPENAI_API_KEY, GEMINI_API_KEY, or GROQ_API_KEY in environment variables.'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
    err.code = 'AI_PROVIDER_NOT_CONFIGURED';
    throw err;
  }

  const env = getEnv();
  const context = await buildHaiderBusinessContext();
  const systemPrompt = buildSystemPrompt(context, params.language);
  const recentHistory = params.history.slice(-14);

  if (status.activeProvider === 'openai' || status.activeProvider === 'groq') {
    const isGroq = status.activeProvider === 'groq';
    const endpoint = isGroq
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://api.openai.com/v1/chat/completions';
    const apiKey = isGroq ? env.GROQ_API_KEY : env.OPENAI_API_KEY;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: status.activeModel,
        temperature: 0.4,
        max_tokens: 700,
        messages: [
          { role: 'system', content: systemPrompt },
          ...recentHistory,
          { role: 'user', content: params.message },
        ],
      }),
      signal: AbortSignal.timeout(25000),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      const err = new Error(
        `${status.activeProvider.toUpperCase()} API error (${response.status}): ${errorBody.slice(0, 240)}`
      ) as Error & { statusCode?: number; code?: string };
      err.statusCode = 502;
      err.code = 'AI_UPSTREAM_ERROR';
      throw err;
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      const err = new Error('AI provider returned an empty response') as Error & {
        statusCode?: number;
        code?: string;
      };
      err.statusCode = 502;
      err.code = 'AI_EMPTY_RESPONSE';
      throw err;
    }

    return { reply, provider: status.activeProvider, model: status.activeModel };
  }

  // Google Gemini REST API
  const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    status.activeModel
  )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

  const contents = [
    ...recentHistory.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: [{ text: params.message }] },
  ];

  const response = await fetch(geminiEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 700,
      },
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    const err = new Error(
      `GEMINI API error (${response.status}): ${errorBody.slice(0, 240)}`
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 502;
    err.code = 'AI_UPSTREAM_ERROR';
    throw err;
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const reply = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? '')
    .join('')
    .trim();

  if (!reply) {
    const err = new Error('Gemini returned an empty response') as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 502;
    err.code = 'AI_EMPTY_RESPONSE';
    throw err;
  }

  return { reply, provider: 'gemini', model: status.activeModel };
}

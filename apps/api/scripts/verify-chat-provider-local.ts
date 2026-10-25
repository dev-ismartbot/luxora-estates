import { ApiConfig } from '../src/config/config.module.js';
import { loadEnvironment } from '../src/config/environment.js';
import { HttpChatProvider } from '../src/chat/chat.provider.js';
import { emptyFilters } from '../src/chat/chat.interpretation.js';

// Explicit opt-in: never run from startup, migrations, test/check or CI.
async function verify() {
  const env = loadEnvironment();
  if (env.APP_ENV !== 'local' || env.NODE_ENV !== 'development') throw new Error('local only');
  const provider = new HttpChatProvider(new ApiConfig(env));
  if (process.argv.includes('--configuration-only')) {
    console.log(
      JSON.stringify({
        provider: env.CHAT_PROVIDER,
        providerConfigured: provider.configured(),
        sessionSigningConfigured: Boolean(env.CHAT_SESSION_SECRET ?? env.JWT_SECRET),
        inferenceRun: false,
      }),
    );
    return;
  }
  if (!provider.configured()) {
    console.log('NOT RUN: provider configuration is missing. No inference request was made.');
    process.exitCode = 2;
    return;
  }
  const deadline = AbortSignal.timeout(60_000);
  const fixtures = [
    {
      message: 'Find villas in Hyderabad under 3 crore INR',
      check: (v: Awaited<ReturnType<HttpChatProvider['plan']>>) =>
        ['search', 'refine'].includes(v.intent) &&
        v.filters.city?.toLowerCase() === 'hyderabad' &&
        v.filters.maxPriceInr !== undefined &&
        Number(v.filters.maxPriceInr) === 30_000_000,
    },
    {
      message: 'Compare the first and second properties',
      check: (v: Awaited<ReturnType<HttpChatProvider['plan']>>) =>
        v.intent === 'compare' && v.references.join(',') === '1,2',
    },
    {
      message: 'Explain freehold ownership',
      check: (v: Awaited<ReturnType<HttpChatProvider['plan']>>) => v.intent === 'general',
    },
  ];
  fixtures.push(
    {
      message: 'Find apartments in Dubai under AED 2 million',
      check: (v) => v.filters.budgetCurrency === 'AED' && v.filters.maxPriceInr === '2000000',
    },
    {
      message: 'Find houses in London below GBP 1 million with at least 3 bathrooms',
      check: (v) =>
        v.filters.budgetCurrency === 'GBP' &&
        v.filters.maxPriceInr === '1000000' &&
        v.filters.minBathrooms === 3,
    },
    {
      message: 'Find villas with carpet area between 1000 and 2000 square feet',
      check: (v) =>
        v.filters.areaUnit === 'sqft' &&
        v.filters.areaBasis === 'carpet' &&
        v.filters.minArea === '1000',
    },
    {
      message: 'Find listings by Verified Homes company',
      check: (v) => v.filters.company?.toLowerCase() === 'verified homes',
    },
    {
      message: 'Remove the pool requirement but keep gym',
      check: (v) => v.removeAmenities.includes('pool') || v.clear.includes('required'),
    },
    { message: 'Show more results', check: (v) => v.intent === 'more' },
    {
      message: 'Find homes within fifteen minutes of the airport',
      check: (v) => v.intent === 'clarify' && Boolean(v.question),
    },
    {
      message: 'Dubaï: appartement à moins de 2000000 AED',
      check: (v) => v.filters.budgetCurrency === 'AED' && v.filters.maxPriceInr === '2000000',
    },
  );
  const results = [];
  for (const fixture of fixtures) {
    const started = performance.now();
    try {
      const plan = await provider.plan(fixture.message, emptyFilters(), [], deadline);
      results.push({
        case: results.length + 1,
        passed: fixture.check(plan),
        durationMs: Math.round(performance.now() - started),
      });
    } catch (error) {
      const category =
        error instanceof Error && /^provider_http_\d{3}$/.test(error.message)
          ? error.message
          : 'invalid_or_unavailable';
      results.push({
        case: results.length + 1,
        passed: false,
        category,
        durationMs: Math.round(performance.now() - started),
      });
      if (category === 'provider_http_429') break;
    }
  }
  const guidance = await provider
    .general('Explain freehold ownership in general terms.', [], deadline)
    .catch(() => '');
  console.log(
    JSON.stringify({
      provider: env.CHAT_PROVIDER,
      model: env.CHAT_PROVIDER === 'groq' ? env.GROQ_MODEL : env.OLLAMA_MODEL,
      interpretationChecks: results,
      guidanceReturned: guidance.length > 0,
      scope: 'synthetic-provider-smoke-only',
    }),
  );
  if (results.some((v) => !v.passed)) process.exitCode = 1;
}
verify().catch(() => {
  console.error(
    'Chat provider verification failed. Provider payloads and configuration are intentionally not printed.',
  );
  process.exitCode = 1;
});

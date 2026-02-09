# Phase 1: Foundation & Single-Agent Validation - Research

**Researched:** 2026-02-09
**Domain:** Next.js web application with AI-powered text extraction via Claude API
**Confidence:** HIGH

## Summary

Phase 1 establishes a modern web application using Next.js 16.1 App Router with React 19 Server Components for the foundation. The core functionality involves accepting interview transcript text input, streaming it to Claude API for structured insight extraction, and displaying real-time progress with error handling.

The recommended stack leverages Next.js server actions for form handling with Zod validation, the official Anthropic SDK for TypeScript with streaming support, and shadcn/ui components with Tailwind CSS for the interface. This stack is production-ready as of early 2026, with React 19 stable and Next.js 16.1 shipping with full support for all required features.

For single-agent insight extraction, Claude's structured outputs feature (public beta since November 2025) guarantees JSON schema compliance, eliminating the need for custom parsing logic or retry mechanisms. Streaming provides real-time progress feedback using Server-Sent Events, with the SDK handling event accumulation and error recovery.

**Primary recommendation:** Use Next.js 16.1+ App Router with Server Components for data fetching, Server Actions for form submission, Anthropic SDK streaming with structured outputs for extraction, and shadcn/ui for the interface. Avoid client-side state management for the form flow - keep it server-driven.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js | 16.1.6+ | Web framework | Official React framework, App Router is stable and recommended for new projects |
| React | 19 | UI library | Latest stable, built-in support in Next.js 16, includes useActionState and useFormStatus |
| @anthropic-ai/sdk | latest | Claude API client | Official SDK from Anthropic, full TypeScript support, built-in streaming |
| TypeScript | 5.x | Type system | Industry standard, required for Zod and full SDK type safety |
| Zod | 3.x | Schema validation | TypeScript-first validation, infers types from schemas, integrates with Server Actions |
| Tailwind CSS | 4.x | Styling | Utility-first CSS, v4 is stable with new @theme directive |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| shadcn/ui | latest | Component library | Copy-paste React components built with Radix UI and Tailwind, accessible out of box |
| Vitest | latest | Unit/component testing | Fast, Vite-powered testing framework with React Testing Library integration |
| Playwright | latest | E2E testing | Cross-browser E2E testing, particularly for async Server Components |
| clsx | latest | Conditional classes | Utility for constructing className strings conditionally |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Next.js | Remix, Vite + React Router | Next.js has better Claude API integration docs and Vercel deployment path |
| shadcn/ui | Chakra UI, Material UI | shadcn/ui gives you code ownership, no dependency version lock-in |
| Zod | Yup, Joi | Zod's TypeScript integration and type inference is superior for Server Actions |
| Vitest | Jest | Vitest is faster, has native ESM/TypeScript support, 2026 momentum favors it |

**Installation:**
```bash
# Initialize Next.js project with TypeScript, Tailwind, App Router
npx create-next-app@latest my-app --typescript --tailwind --app

# Install core dependencies
npm install @anthropic-ai/sdk zod

# Initialize shadcn/ui (installs components as you need them)
npx shadcn@latest init

# Install testing dependencies
npm install -D vitest @vitejs/plugin-react @testing-library/react @testing-library/jest-dom
npm install -D playwright @playwright/test
```

## Architecture Patterns

### Recommended Project Structure
```
src/
├── app/                    # Next.js App Router
│   ├── layout.tsx         # Root layout
│   ├── page.tsx           # Home page with transcript form
│   ├── api/               # API routes if needed
│   └── actions/           # Server Actions
│       └── extract.ts     # Claude extraction logic
├── components/            # React components
│   ├── ui/               # shadcn/ui components
│   ├── transcript-form.tsx
│   ├── insight-display.tsx
│   └── progress-indicator.tsx
├── lib/                   # Utilities
│   ├── claude.ts         # Claude client initialization
│   ├── schemas.ts        # Zod schemas
│   └── utils.ts          # Helper functions
└── types/                 # TypeScript types
    └── insights.ts       # Insight type definitions
```

### Pattern 1: Server Action with Streaming Progress
**What:** Server Actions handle form submission and stream Claude API responses back to the client
**When to use:** Any form that needs real-time progress updates from async server operations
**Example:**
```typescript
// Source: https://nextjs.org/docs/app/guides/forms
// app/actions/extract.ts
'use server';

import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';

const TranscriptSchema = z.object({
  transcript: z.string().min(100, 'Transcript must be at least 100 characters')
});

export async function extractInsights(prevState: any, formData: FormData) {
  // Validate input
  const validatedFields = TranscriptSchema.safeParse({
    transcript: formData.get('transcript'),
  });

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
    };
  }

  // Call Claude API with streaming
  const client = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
  });

  try {
    const stream = client.messages.stream({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 4096,
      messages: [{
        role: 'user',
        content: validatedFields.data.transcript
      }],
      stream: true,
    });

    // Accumulate and return final message
    const message = await stream.finalMessage();

    return {
      success: true,
      insights: JSON.parse(message.content[0].text),
    };
  } catch (error) {
    return {
      errors: { _form: ['Failed to extract insights. Please try again.'] },
    };
  }
}
```

### Pattern 2: Client Component with useActionState for Form State
**What:** Use useActionState hook to manage server action state including pending status and errors
**When to use:** Forms that call Server Actions and need to show loading states and validation errors
**Example:**
```typescript
// Source: https://react.dev/reference/react/useActionState
// components/transcript-form.tsx
'use client';

import { useActionState } from 'react';
import { extractInsights } from '@/app/actions/extract';

export function TranscriptForm() {
  const [state, formAction, pending] = useActionState(extractInsights, null);

  return (
    <form action={formAction}>
      <textarea
        name="transcript"
        disabled={pending}
      />
      {state?.errors?.transcript && (
        <p className="text-red-500">{state.errors.transcript}</p>
      )}
      <button type="submit" disabled={pending}>
        {pending ? 'Extracting...' : 'Extract Insights'}
      </button>
    </form>
  );
}
```

### Pattern 3: Structured Outputs with JSON Schema
**What:** Use Claude's structured outputs feature to guarantee JSON schema compliance
**When to use:** When extracting structured data from unstructured text (our insight extraction use case)
**Example:**
```typescript
// Source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
// lib/schemas.ts
import { z } from 'zod';

export const InsightSchema = z.object({
  painPoints: z.array(z.object({
    title: z.string(),
    description: z.string(),
    severity: z.enum(['high', 'medium', 'low']),
  })),
  processes: z.array(z.object({
    name: z.string(),
    steps: z.array(z.string()),
    inefficiencies: z.array(z.string()),
  })),
  opportunities: z.array(z.object({
    title: z.string(),
    description: z.string(),
    impact: z.enum(['high', 'medium', 'low']),
  })),
});

// Use with Claude API
const response = await client.messages.create({
  model: 'claude-sonnet-4-5-20250929',
  max_tokens: 4096,
  messages: [{ role: 'user', content: transcript }],
  // Structured outputs require beta header
  // Beta header: 'anthropic-beta: structured-outputs-2025-11-13'
  tools: [{
    name: 'extract_insights',
    description: 'Extract insights from interview transcript',
    input_schema: {
      type: 'object',
      properties: {
        painPoints: { /* schema */ },
        processes: { /* schema */ },
        opportunities: { /* schema */ },
      },
      required: ['painPoints', 'processes', 'opportunities'],
    },
  }],
  tool_choice: { type: 'tool', name: 'extract_insights' },
});
```

### Pattern 4: Progressive Enhancement with Server Components
**What:** Default to Server Components for data fetching, only use Client Components when needed
**When to use:** Always - this is the React 19 + Next.js 16 default pattern
**Example:**
```typescript
// Source: https://nextjs.org/docs/app/getting-started/server-and-client-components
// app/page.tsx (Server Component by default)
export default async function HomePage() {
  // Can access environment variables, databases directly
  return (
    <div>
      <h1>Interview Insight Extractor</h1>
      {/* Client Component for interactivity */}
      <TranscriptForm />
    </div>
  );
}

// components/transcript-form.tsx (Client Component)
'use client';  // Only add when you need interactivity

import { useState } from 'react';

export function TranscriptForm() {
  const [text, setText] = useState('');
  // Interactive UI logic here
}
```

### Anti-Patterns to Avoid
- **Adding 'use client' to page components:** Converts entire tree to client components unnecessarily, bloats bundle
- **Not handling pending state:** Forms with no loading indication feel broken - always show pending state
- **Throwing errors in Server Actions for validation:** Use return values for expected errors, not try/catch
- **Parsing streamed JSON manually:** Claude SDK's finalMessage() handles accumulation, don't build custom parsers
- **Using client-side state for form data:** Server Actions + useActionState is the React 19 pattern, avoid useState for forms
- **Ignoring rate limits:** Claude API has token-per-minute limits, implement exponential backoff and respect retry-after headers

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Component library | Custom button/input/modal components | shadcn/ui | Accessibility (ARIA, keyboard nav, screen readers) is extremely complex, shadcn/ui built on Radix UI handles it |
| Form validation | Custom validation logic | Zod schemas + Server Actions | Type safety, automatic type inference, built-in error handling with useActionState |
| LLM streaming | Custom SSE parser | Anthropic SDK's .stream() method | Handles connection errors, event accumulation, partial JSON parsing, error recovery |
| JSON parsing from LLM | Regex extraction + JSON.parse | Claude structured outputs | Guarantees schema compliance, eliminates parsing errors and retry logic |
| Loading states | Manual boolean flags | useActionState pending or useFormStatus | Built into React 19, proper integration with Server Actions lifecycle |
| API rate limiting | Custom retry logic | SDK's built-in retry + exponential backoff | Token bucket algorithm, respects retry-after headers, handles 429 errors properly |

**Key insight:** Modern AI application development (2026) has mature tooling. The DIY era is over - use official SDKs, established validation libraries, and proven component systems. Custom solutions introduce bugs, miss edge cases, and create maintenance burden.

## Common Pitfalls

### Pitfall 1: Converting Entire Pages to Client Components
**What goes wrong:** Adding 'use client' at the page level makes every imported component a client component, even those that don't need interactivity. This bloats the JavaScript bundle and loses server-side rendering benefits.
**Why it happens:** Developers add 'use client' too early when they encounter an error about useState or useEffect, without understanding component boundaries.
**How to avoid:** Only add 'use client' to the smallest component that needs interactivity. Keep pages and layouts as Server Components by default.
**Warning signs:** Large bundle sizes, hydration warnings, components that could be static are rendering on client

### Pitfall 2: Network Errors in Streaming Without Recovery
**What goes wrong:** Streaming connections can drop due to network issues or timeouts, causing the entire request to fail after partial processing.
**Why it happens:** Developers test on localhost with perfect connections and don't account for real-world network instability.
**How to avoid:** Implement error recovery by capturing partial responses and resuming from where the stream was interrupted. Use the SDK's error handling features.
**Warning signs:** Users report "connection lost" errors mid-extraction, inconsistent results across different network conditions

### Pitfall 3: Serialization Errors Between Server and Client
**What goes wrong:** Server Components try to pass functions, Date objects, or complex class instances to Client Components, causing hydration mismatches or serialization errors.
**Why it happens:** Misunderstanding the boundary between server and client - props passed from Server to Client Components must be JSON-serializable.
**How to avoid:** Only pass plain objects, strings, numbers, arrays through the Server/Client boundary. Convert Dates to ISO strings, functions to plain data.
**Warning signs:** "X cannot be serialized" errors, hydration mismatches, React throwing away server HTML and re-rendering

### Pitfall 4: Exceeding Claude API Rate Limits
**What goes wrong:** Rapid requests hit token-per-minute limits, causing 429 errors and failed extractions.
**Why it happens:** Not implementing backoff logic or monitoring token usage. Development uses minimal tokens, production hits limits fast.
**How to avoid:** Implement exponential backoff with jitter, respect retry-after headers, use prompt caching to reduce ITPM counts, monitor token usage with observability tools.
**Warning signs:** 429 errors in logs, failed requests during high usage, intermittent extraction failures

### Pitfall 5: Missing Validation Error Display
**What goes wrong:** Server Action returns validation errors but they're not displayed to the user, making the form appear broken.
**Why it happens:** useActionState returns errors in state but the component doesn't render them.
**How to avoid:** Always check state?.errors after form submission and display field-level and form-level errors clearly.
**Warning signs:** Form submission does nothing visible, users confused about why submission "failed," no error feedback

### Pitfall 6: Incomplete JSON from Streaming
**What goes wrong:** Attempting to parse JSON from a stream before it's complete results in parsing errors.
**Why it happens:** Developer assumes each stream chunk is complete JSON, but Claude sends partial JSON deltas.
**How to avoid:** Use SDK's finalMessage() to accumulate the complete response, or handle partial JSON parsing with libraries designed for it. Never JSON.parse() mid-stream.
**Warning signs:** "Unexpected end of JSON input" errors, malformed data in UI, inconsistent extraction results

### Pitfall 7: Storing Secrets in Wrong Environment Variables
**What goes wrong:** API keys stored in NEXT_PUBLIC_ prefixed variables get exposed to the browser, creating security vulnerabilities.
**Why it happens:** Confusion about Next.js environment variable naming conventions - NEXT_PUBLIC_ inlines variables into the client bundle.
**How to avoid:** Never prefix secrets with NEXT_PUBLIC_. Store API keys in .env.local (never committed), access only in Server Components/Actions.
**Warning signs:** API keys visible in browser devtools, network tab showing keys in requests, security scanning tools flagging exposed secrets

## Code Examples

Verified patterns from official sources:

### Basic Claude API Streaming
```typescript
// Source: https://github.com/anthropics/anthropic-sdk-typescript
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// Option 1: Stream with event handlers
await client.messages.stream({
  messages: [{ role: 'user', content: 'Hello' }],
  model: 'claude-sonnet-4-5-20250929',
  max_tokens: 1024,
}).on('text', (text) => {
  console.log(text);
});

// Option 2: Get final message without handling events
const stream = client.messages.stream({
  max_tokens: 128000,
  messages: [{ role: 'user', content: 'Write a detailed analysis...' }],
  model: 'claude-sonnet-4-5-20250929',
});

const message = await stream.finalMessage();
console.log(message.content[0].text);
```

### Server Action with Validation
```typescript
// Source: https://nextjs.org/docs/app/guides/forms
'use server';

import { z } from 'zod';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export async function signUp(prevState: any, formData: FormData) {
  const validatedFields = schema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
    };
  }

  // Process validated data
  return { success: true };
}
```

### Client Form with useActionState
```typescript
// Source: https://react.dev/reference/react/useActionState
'use client';

import { useActionState } from 'react';
import { signUp } from '@/app/actions/auth';

export function SignUpForm() {
  const [state, formAction, pending] = useActionState(signUp, null);

  return (
    <form action={formAction}>
      <input name="email" type="email" disabled={pending} />
      {state?.errors?.email && <p>{state.errors.email}</p>}

      <input name="password" type="password" disabled={pending} />
      {state?.errors?.password && <p>{state.errors.password}</p>}

      <button type="submit" disabled={pending}>
        {pending ? 'Submitting...' : 'Sign Up'}
      </button>
    </form>
  );
}
```

### Progress Indicator with useFormStatus
```typescript
// Source: https://react.dev/reference/react-dom/hooks/useFormStatus
'use client';

import { useFormStatus } from 'react-dom';

export function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button type="submit" disabled={pending}>
      {pending ? (
        <>
          <Spinner className="mr-2" />
          Processing...
        </>
      ) : (
        'Submit'
      )}
    </button>
  );
}
```

### Zod Schema with Type Inference
```typescript
// Source: https://zod.dev/
import { z } from 'zod';

// Define schema
const UserSchema = z.object({
  name: z.string(),
  age: z.number().min(18),
  email: z.string().email(),
});

// Infer TypeScript type from schema
type User = z.infer<typeof UserSchema>;

// Use in validation
const result = UserSchema.safeParse(data);
if (result.success) {
  // result.data is type User
  console.log(result.data.email);
} else {
  // result.error contains validation errors
  console.error(result.error.issues);
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Pages Router | App Router with Server Components | Next.js 13 (2022), stable in 15+ (2025) | Better performance, simpler data fetching, automatic code splitting |
| useState for forms | useActionState + Server Actions | React 19 (Dec 2024) | Server-side validation, progressive enhancement, no client state needed |
| Custom JSON parsing | Structured outputs with JSON schema | Anthropic (Nov 2025, public beta) | Guaranteed schema compliance, zero parsing errors |
| Jest | Vitest | 2024-2026 momentum shift | Faster, native ESM/TypeScript, better DX |
| Manual retry logic | SDK built-in retry with exponential backoff | Modern SDKs standard | Handles rate limits properly, respects retry-after headers |
| Component libraries as dependencies | shadcn/ui copy-paste components | 2023-2026 | Code ownership, no version lock-in, full customization |

**Deprecated/outdated:**
- **getServerSideProps/getStaticProps**: Replaced by Server Components with async/await in App Router
- **API routes for form handling**: Replaced by Server Actions for mutations
- **Custom form state management (Formik, React Hook Form)**: React 19's useActionState is built-in and simpler for server-driven forms
- **JSON mode without schema**: Structured outputs guarantees compliance, JSON mode was best effort

## Open Questions

1. **Should we use streaming for UI updates or just for final result?**
   - What we know: SDK supports both streaming with event handlers and finalMessage() for complete response
   - What's unclear: User experience tradeoff - does showing partial extraction improve perceived performance or confuse users?
   - Recommendation: Start with finalMessage() for simplicity in Phase 1, add streaming UI updates in Phase 2 if user testing shows value

2. **What's the appropriate max_tokens value for transcript extraction?**
   - What we know: Claude API has model-specific token limits, structured outputs may use more tokens
   - What's unclear: Average token usage for our specific extraction task, whether transcripts will hit limits
   - Recommendation: Start with 4096 max_tokens, monitor usage, adjust based on real data. Log warnings if approaching limit.

3. **Should we cache Claude prompts?**
   - What we know: Prompt caching reduces ITPM rate limits, useful for repeated static content
   - What's unclear: Whether our extraction prompt is stable enough to cache, ROI on implementation complexity
   - Recommendation: Skip in Phase 1 (single agent, simple prompt). Revisit in Phase 2+ when multi-agent adds complexity.

4. **How should we handle very long transcripts (>200k tokens)?**
   - What we know: Claude Sonnet 4.5 supports 200k context window
   - What's unclear: Whether users will submit transcripts exceeding this, performance implications
   - Recommendation: Set UI limit at 100k characters (~25k tokens with safety margin), show clear error if exceeded. Implement chunking only if users request it.

## Sources

### Primary (HIGH confidence)
- Next.js Official Documentation - https://nextjs.org/docs - Current versions, App Router, Server Components, Server Actions
- Anthropic SDK TypeScript - https://github.com/anthropics/anthropic-sdk-typescript - Official SDK, streaming, structured outputs
- Claude API Docs - https://platform.claude.com/docs - Streaming, rate limits, structured outputs
- React 19 Documentation - https://react.dev - useActionState, useFormStatus, Server Components
- Zod Documentation - https://zod.dev/ - Schema validation, type inference

### Secondary (MEDIUM confidence)
- [Next.js 16 Release](https://nextjs.org/blog) - Verified stable version
- [Anthropic Structured Outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) - Verified November 2025 public beta
- [shadcn/ui Documentation](https://ui.shadcn.com/) - Component library patterns, Tailwind v4 support
- [React Best Practices - Vercel](https://vercel.com/blog/introducing-react-best-practices) - Verified modern patterns
- [Best Practices of Next.js Development in 2026](https://www.serviots.com/blog/nextjs-development-best-practices) - Verified App Router recommendations
- [Next.js 15 and Beyond](https://medium.com/@beenakumawat003/next-js-15-and-beyond-the-future-of-full-stack-react-in-2026-advanced-guide-with-deep-insights-d7253dc46205) - 2026 patterns verified
- [Production-Grade Agentic Apps with AG-UI](https://medium.datadriveninvestor.com/production-grade-agentic-apps-with-ag-ui-real-time-streaming-guide-2026-5331c452684a) - Streaming patterns
- [LLM Observability Tools 2026](https://lakefs.io/blog/llm-observability-tools/) - Monitoring approaches
- [Claude API Rate Limits](https://platform.claude.com/docs/en/api/rate-limits) - Official rate limit documentation
- [Vitest vs Jest 30: 2026 Testing](https://dev.to/dataformathub/vitest-vs-jest-30-why-2026-is-the-year-of-browser-native-testing-2fgb) - Modern testing patterns

### Tertiary (LOW confidence - for validation)
- Various Medium articles on Server Actions, streaming, and form handling - Cross-referenced with official docs

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - All recommendations verified with official docs, versions confirmed current for 2026
- Architecture: HIGH - Patterns from Next.js and React official documentation, current best practices
- Pitfalls: HIGH - Multiple sources confirming common mistakes, verified with official error documentation

**Research date:** 2026-02-09
**Valid until:** 2026-03-09 (30 days - stack is stable, but AI tooling evolves quickly)

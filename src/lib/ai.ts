// Client-side helpers for AI text generation.
// All requests go through the server endpoint /api/ai (see api/ai.ts), which
// calls OpenAI with OPENAI_API_KEY. No API key is ever shipped to the browser.

const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 1000; // 1 second

type Attachment = { data: string; mimeType: string; name?: string };
type AIMessage = { role: 'user' | 'assistant'; content: string; attachments?: Attachment[] };

export class AIRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'AIRequestError';
    this.status = status;
  }
}

/** Sends one generation request to /api/ai and returns the response text. */
export async function generateText(opts: {
  system?: string;
  messages: AIMessage[];
  tier?: 'fast' | 'pro';
  json?: boolean;
  maxTokens?: number;
  timeoutMs?: number;
  timeoutMessage?: string;
}): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 300000);
  try {
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system: opts.system,
        messages: opts.messages,
        tier: opts.tier,
        json: opts.json,
        maxTokens: opts.maxTokens,
      }),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const fallback = res.status === 404
        ? 'The AI endpoint (/api/ai) was not found. Make sure the api/ folder is deployed.'
        : `AI request failed (${res.status})`;
      throw new AIRequestError(data?.error || fallback, res.status);
    }
    if (!data || typeof data.text !== 'string') {
      throw new AIRequestError('The AI endpoint returned an unexpected response.', 502);
    }
    return data.text;
  } catch (error: any) {
    if (error?.name === 'AbortError') {
      throw new Error(opts.timeoutMessage || 'AI request timed out');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function callAIWithRetry<T>(fn: () => Promise<T>, retries = MAX_RETRIES, delay = INITIAL_RETRY_DELAY): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    const status = error?.status;
    const isTransientError =
      status === 429 || status === 500 || status === 502 || status === 503 || status === 504 ||
      error?.message?.includes('Failed to fetch') ||
      error?.message?.includes('fetch failed');

    if (retries > 0 && isTransientError) {
      console.warn(`AI request error (retrying in ${delay}ms...):`, error.message);
      await new Promise(resolve => setTimeout(resolve, delay));
      return callAIWithRetry(fn, retries - 1, delay * 2);
    }
    throw error;
  }
}

const blobUrlToBase64 = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}`);
  const blob = await res.blob();
  return new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(blob);
  });
};

export const chatWithAI = async (
  messages: { 
    role: string, 
    content: string, 
    fileData?: string, 
    fileType?: string, 
    files?: { url: string, name: string, type: string, data?: string }[] 
  }[], 
  systemInstruction?: string
) => {
  const isSupported = (type: string) =>
    type.startsWith('image/') || type === 'application/pdf' || type.startsWith('text/');

  const converted: AIMessage[] = await Promise.all(messages.map(async m => {
    let content = m.content;
    const attachments: Attachment[] = [];

    if (m.files && m.files.length > 0) {
      for (const file of m.files) {
        if (file.data) {
          attachments.push({ data: file.data.split(',')[1] || file.data, mimeType: file.type, name: file.name });
        } else if (isSupported(file.type)) {
          try {
            attachments.push({ data: await blobUrlToBase64(file.url), mimeType: file.type, name: file.name });
          } catch (e) {
            console.error("Failed to fetch file for AI request:", e);
            content += `\n[Reference File: ${file.name} - ${file.url}]`;
          }
        } else {
          content += `\n[Reference File: ${file.name} - ${file.url}]`;
        }
      }
    }

    if (m.fileData && m.fileType && (!m.files || m.files.length === 0)) {
      if (m.fileData.startsWith('http')) {
        if (m.fileType.startsWith('image/')) {
          try {
            attachments.push({ data: await blobUrlToBase64(m.fileData), mimeType: m.fileType });
          } catch (e) {
            console.error("Failed to fetch file for AI request:", e);
            content += `[Attached File: ${m.fileData}]`;
          }
        } else {
          content += `\n[Reference File: ${m.fileData}]`;
        }
      } else {
        attachments.push({ data: m.fileData.split(',')[1] || m.fileData, mimeType: m.fileType });
      }
    }

    return {
      role: m.role === "user" ? "user" : "assistant",
      content,
      ...(attachments.length ? { attachments } : {})
    } as AIMessage;
  }));

  return callAIWithRetry(() => generateText({
    system: systemInstruction || `You are the Yacht Labs Assistant. Provide clear, accurate, and concise information. If the user asks for a project build, refer them to the Synthesis Engine.`,
    messages: converted,
    maxTokens: 16000,
    timeoutMessage: 'Chat synthesis timed out',
  }));
};

export const generateDesignPrompt = async (
  target: 'app' | 'landing' | 'custom' | 'deck' | 'brand' | 'bait' | 'landing_gen' | 'scaffolder',
  context: string,
  files?: { data: string, type: string }[],
  designSystem?: any
) => {
  const targetLabel = 
    target === 'app' ? 'full-stack application' : 
    target === 'landing' ? 'landing page' : 
    'Project Brief';

  const designContext = designSystem ? `
    DESIGN IDENTITY SYSTEM (Inherit these tokens strictly):
    - Theme Category: ${designSystem.theme}
    - Primary Color: ${designSystem.tokens?.primary}
    - Background Color: ${designSystem.tokens?.background}
    - Text Color: ${designSystem.tokens?.text}
    - Typography: Headings use ${designSystem.typography?.heading}, Body uses ${designSystem.typography?.body}
    - Density: ${designSystem.density} layout
    - Style Primitives: Corner Radius: ${designSystem.componentStyle?.radius}, Shadows: ${designSystem.componentStyle?.shadow}, Component Style: ${designSystem.componentStyle?.style}
    
    ACCESSIBILITY & CONTRAST RULES:
    1. NEVER hardcode "text-white" or "bg-white" for primary content. Use CSS variables: var(--text), var(--background), var(--surface).
    2. Ensure text contrast ratio of at least 4.5:1. If the theme is Brutalist (White background), all text must be Black.
    3. Use var(--primary) for accents and CTA buttons.
    4. Maintain hierarchy using font weight and size, not just color shifts.
    
    Ensure all Tailwind classes and custom CSS reflect this precise identity.
  ` : '';

  const specificInstructions = 
    target === 'app' ? `
      Focus on:
      1. Functional Logic & State Management
      2. Comprehensive Data Flow
      3. User Authentication flows
      4. Database Schema representation
      5. Complex interactive components
      ${designContext}
    ` : 
    target === 'landing' ? `
      Focus on:
      1. Hero Section (Headline, Subheadline, CTA)
      2. Problem/Solution Framework
      3. Feature Breakdown
      4. Conversion-focused Copy
      ${designContext}
    ` : `
      Focus on overall project vision and architecture.
      ${designContext}
    `;

  const attachments: Attachment[] = [];
  if (files && files.length > 0) {
    for (const file of files.slice(0, 3)) {
      const base64Data = file.data.split(',')[1] || file.data;
      if (file.type.startsWith('image/') || file.type === 'application/pdf' || file.type.startsWith('text/')) {
        attachments.push({ data: base64Data, mimeType: file.type });
      }
    }
  }

  return callAIWithRetry(() => generateText({
    system: `SYSTEM: You are the Yacht Labs Synthesis Engine, a senior design engineer and project architect. Your goal is to produce a ROBUST, HIGH-END Project Architecture using the latest modern design standards.

1. INTERNAL LOGIC: Before outputting, perform a thorough "Step-by-Step" analysis of the user's request. Wrap your internal reasoning in <thought> tags.
   - Analyze requirements, define data structures, map components, and plan the visual hierarchy.

2. STRUCTURE: ONLY output essential functional files. Every file must be functional and ready for immediate deployment.
   - Primary entry: index.html
   - Logic: script.js or main.js
   - Specialized styles: patterns.css (optional, preference for Tailwind utility classes)

3. MULTI-FILE LOGIC: Use the delimiter [FILE: filename.ext] before each file's content. This is CRITICAL for parsing.

4. DESIGN AESTHETIC:
   - FONT: Use "Inter" (sans-serif) as the primary font and "JetBrains Mono" for technical data or accents.
   - THEME: Default to a refined "SaaS Modern" look. Use high-contrast ratios (min 4.5:1).
   - STYLING: Use Tailwind CSS via CDN in index.html. Avoid custom CSS files unless necessary for complex animations.
   - ANIMATION: Incorporate subtle Framer Motion-style entrance animations using CSS transitions or simple script-based interactions.

5. BRAND IDENTITY (YACHT LABS):
   - FAVICON: Use this SVG in <head>: <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 3 3'%3E%3Crect width='1' height='1' fill='white'/%3E%3Crect x='2' width='1' height='1' fill='white'/%3E%3Crect x='1' y='1' width='1' height='1' fill='white'/%3E%3Crect y='2' width='1' height='1' fill='white'/%3E%3Crect x='2' y='2' width='1' height='1' fill='white'/%3E%3C/svg%3E" />
   - LOGO: Use a 3x3 gapless grid: <div class="grid grid-cols-3 gap-0 w-6 h-6"><div class="bg-white"></div><div></div><div class="bg-white"></div><div></div><div class="bg-white"></div><div></div><div class="bg-white"></div><div></div><div class="bg-white"></div></div>

6. COMPONENT QUALITY:
   - ACCESSIBILITY: Use semantic HTML (<nav>, <main>, <section>, <article>, <footer>). Include aria-labels for buttons and inputs.
   - RESPONSIVENESS: Ensure mobile-first precision. Use Tailwind's sm:, md:, lg: prefixes for layouts.
   - CONTENT: Populate components with realistic, compelling data—no "Lorem Ipsum". Use vivid, industry-specific copy.

7. LINK INTEGRITY & NAVIGATION:
   - Use anchor links (#features, #pricing) and ensure the corresponding IDs exist.
   - For links that aren't implemented yet, use "javascript:void(0)" and trigger a "Coming Soon" toast message.

8. FORMATTING: Output strictly in Markdown. Wrap each file's content in exactly ONE set of triple backticks after its [FILE: ...] header.

9. NO ARTIFACTS: Do NOT include horizontal rules (---) or horizontal line placeholders between files. Do NOT truncate code.

10. COMMENCEMENT: Start immediately with [PROJECT ARCHITECTURE INITIALIZED].`,
    messages: [{ role: 'user', content: `You are a world-class creative director and design engineer. 
    Your task is to synthesize the provided research and notes into a FULLY FUNCTIONAL, production-ready ${targetLabel}.
    
    The output MUST be a complete, self-contained project architecture consisting of functional HTML, CSS, and JS.
    
    ${specificInstructions}
    
    Context/Notes: ${context}`, ...(attachments.length ? { attachments } : {}) }],
    maxTokens: 24000,
    timeoutMessage: 'Prompt generation timed out. Please try with fewer files or a shorter context.',
  }));
};

export const editSynthesis = async (
  prompt: string, 
  currentState: string, 
  target: 'app' | 'file',
  designSystem?: any
) => {
  const systemInstruction = `SYSTEM: You are the Yacht Labs Editor. Your goal is to MODIFY existing source code based on the user's request.
1. CONTEXT: You will receive the current source code (HTML/CSS/JS) of the application.
2. OUTPUT: Return the COMPLETE modified source code. Do not truncate.
3. REASONING: Include a "reasoning" array of strings in your JSON response detailing your design decisions.
4. FORMATTING: Return strictly valid JSON with two fields: "reasoning" (array) and "content" (string containing the full modified source code).
5. DESIGN ADHERENCE: Maintain the existing style and design system if provided.
6. PRECISION: Only modify the sections requested by the user, but return the full file.
7. BRAND INTEGRITY: Ensure the logo and trust links follow the brand standards (Grid-3, Gap-0 logo; no 404 links).`;

  const text = await generateText({
    system: systemInstruction,
    messages: [{ role: 'user', content: `User Request: ${prompt}\n\nCurrent Source Code:\n${currentState}` }],
    tier: 'pro',
    json: true,
    maxTokens: 32000,
  });

  return JSON.parse(text);
};

export const validateSynthesis = async (originalGoal: string, generatedBuild: string) => {
  const responseText = await callAIWithRetry(() => generateText({
    messages: [{
      role: 'user',
      content: `VALIDATION AUDIT: Evaluate the generated project build against the following Yacht Labs standards:
          
          ORIGNAL GOAL: ${originalGoal}
          
          STANDARDS:
          1. FIDELITY: Does it achieve the core functional goal?
          2. BRAND: Is the Yacht Labs 3x3 gapless grid logo implemented?
          3. DESIGN: Does it use semantic modern HTML sections and Inter font?
          4. CONTENT: Is the copy industry-specific and realistic (no lorem ipsum)?
          
          GENERATED BUILD (Sample):
          ${generatedBuild.substring(0, 3000)}
          
          Respond with "YES" if it passes all criteria. If NO, provide a 1-sentence instruction on what specific element is missing or incorrect.`,
    }],
    maxTokens: 2000,
    timeoutMs: 60000,
    timeoutMessage: 'Validation timed out',
  }));

  const result = responseText.trim().toUpperCase();
  return {
    isValid: result.startsWith('YES'),
    reason: result.startsWith('NO') ? result.replace('NO', '').trim() : null
  };
};

/** Turns AI request errors into a readable message. */
export const describeAIError = (error: any): string => {
  const msg: string = error?.message || String(error || '');
  const status: number | undefined = error?.status;
  if (/OPENAI_API_KEY is not configured/i.test(msg)) {
    return 'OPENAI_API_KEY is not set on the server. Add it to your environment variables and redeploy.';
  }
  if (status === 401 || /Incorrect API key|invalid_api_key/i.test(msg)) {
    return 'OpenAI rejected the API key. Check OPENAI_API_KEY in your environment variables and redeploy.';
  }
  if (status === 403) {
    return `OpenAI denied access: ${msg}`;
  }
  if (status === 429) {
    return /quota|billing/i.test(msg)
      ? 'OpenAI quota exceeded. Check billing on your OpenAI account.'
      : 'OpenAI rate limit reached. Wait a moment and try again.';
  }
  return msg || 'An unexpected error occurred.';
};

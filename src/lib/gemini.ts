import OpenAI from 'openai';

const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 1000; // 1 second

export const getGeminiKey = () => {
  // process.env.OPENAI_API_KEY is replaced at build time by Vite (see vite.config.ts define block).
  // Make sure OPENAI_API_KEY is set in your Vercel project environment variables.
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    console.warn("OpenAI API key is missing. Add OPENAI_API_KEY to your Vercel environment variables.");
  }
  return key;
};

export async function callGeminiWithRetry(fn: () => Promise<any>, retries = MAX_RETRIES, delay = INITIAL_RETRY_DELAY): Promise<any> {
  try {
    return await fn();
  } catch (error: any) {
    const isTransientError = 
      error?.message?.includes('503') || 
      error?.message?.includes('Service Unavailable') ||
      error?.message?.includes('504') ||
      error?.message?.includes('Gateway Timeout') ||
      error?.message?.includes('429') ||
      error?.message?.includes('Too Many Requests') ||
      error?.message?.includes('fetch failed');

    if (retries > 0 && isTransientError) {
      console.warn(`OpenAI API error (retrying in ${delay}ms...):`, error.message);
      await new Promise(resolve => setTimeout(resolve, delay));
      return callGeminiWithRetry(fn, retries - 1, delay * 2);
    }
    throw error;
  }
}

export const chatWithGemini = async (
  messages: { 
    role: string, 
    content: string, 
    fileData?: string, 
    fileType?: string, 
    files?: { url: string, name: string, type: string, data?: string }[] 
  }[], 
  systemInstruction?: string
) => {
  const apiKey = getGeminiKey();
  if (!apiKey) throw new Error("OpenAI API key is missing. Please configure it in settings.");
  
  const openai = new OpenAI({ apiKey, dangerouslyAllowBrowser: true });
  
  const formattedMessages: any[] = [];
  
  if (systemInstruction) {
    formattedMessages.push({ role: 'system', content: systemInstruction });
  }

  for (const m of messages) {
    const content: any[] = [{ type: 'text', text: m.content }];
    
    if (m.files && m.files.length > 0) {
      for (const file of m.files) {
        if (file.data) {
          content.push({
            type: 'image_url',
            image_url: { url: file.data }
          });
        } else if (file.type.startsWith('image/')) {
          try {
            const res = await fetch(file.url);
            if (!res.ok) throw new Error(`Failed to fetch ${file.url}`);
            const blob = await res.blob();
            const base64 = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.readAsDataURL(blob);
            });
            content.push({
              type: 'image_url',
              image_url: { url: base64 }
            });
          } catch (e) {
            console.error("Failed to fetch file for OpenAI:", e);
            content.push({ type: 'text', text: `\n[Reference File: ${file.name} - ${file.url}]` });
          }
        } else {
          content.push({ type: 'text', text: `\n[Reference File: ${file.name} - ${file.url}]` });
        }
      }
    }

    if (m.fileData && m.fileType && (!m.files || m.files.length === 0)) {
      if (m.fileData.startsWith('http')) {
        if (m.fileType.startsWith('image/')) {
          try {
            const res = await fetch(m.fileData);
            const blob = await res.blob();
            const base64 = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.readAsDataURL(blob);
            });
            content.push({
              type: 'image_url',
              image_url: { url: base64 }
            });
          } catch (e) {
            console.error("Failed to fetch file for OpenAI:", e);
            content.push({ type: 'text', text: `[Attached File: ${m.fileData}]` });
          }
        } else {
          content.push({ type: 'text', text: `\n[Reference File: ${m.fileData}]` });
        }
      } else {
        content.push({
          type: 'image_url',
          image_url: { url: m.fileData }
        });
      }
    }
    
    formattedMessages.push({ 
      role: m.role === "user" ? "user" : "assistant", 
      content 
    });
  }

  const response = await Promise.race([
    callGeminiWithRetry(() => openai.chat.completions.create({
      model: "gpt-4o",
      messages: formattedMessages,
      temperature: 1,
      top_p: 0.95,
      max_tokens: 8192,
    })),
    new Promise<any>((_, reject) => setTimeout(() => reject(new Error('Chat synthesis timed out')), 300000))
  ]);
  
  return response.choices[0].message.content;
};

export const generateDesignPrompt = async (
  target: 'deck' | 'landing' | 'brand' | 'bait' | 'landing_gen' | 'scaffolder' | 'custom',
  context: string,
  files?: { data: string, type: string }[]
) => {
  const apiKey = getGeminiKey();
  if (!apiKey) throw new Error("OpenAI API key is missing.");
  const openai = new OpenAI({ apiKey, dangerouslyAllowBrowser: true });
  
  const targetLabel = 
    target === 'deck' ? 'investor deck' : 
    target === 'landing' ? 'landing page' : 
    target === 'brand' ? 'brand identity' : 
    target === 'bait' ? 'personalized outreach invite (The Bait)' :
    target === 'landing_gen' ? 'SaaS Landing Page Structure & Copy' :
    target === 'scaffolder' ? 'Project Roadmap & Scaffolding' :
    'Custom Project Brief';

  const specificInstructions = 
    target === 'landing_gen' ? `
      Focus on:
      1. Hero Section (Headline, Subheadline, CTA)
      2. Problem/Solution Framework
      3. Feature Breakdown (Benefit-driven)
      4. Social Proof/Trust Signals
      5. Pricing Tiers & FAQ
      6. Conversion-focused Copywriting
    ` : 
    target === 'scaffolder' ? `
      Focus on:
      1. Project Roadmap (Phases 1-4)
      2. Recommended Tech Stack (Frontend, Backend, DB, Auth)
      3. Initial Task List (Backlog)
      4. Potential Technical Blockers & Solutions
      5. MVP Scope Definition
    ` : target === 'custom' ? `
      Focus on:
      1. Core Value Proposition
      2. User Experience Flow
      3. Technical Architecture
      4. Visual Language & Branding
      5. Implementation Roadmap
    ` : `
      Include specific instructions for:
      1. Visual Style & Aesthetic (e.g., Minimalist, Brutalist, Swiss Modern)
      2. Color Palette (with hex codes if applicable)
      3. Typography (font pairings and hierarchy)
      4. Layout & Composition (grid systems, spacing, focal points)
      5. Key Content Sections & Messaging
      6. Specific Imagery or Asset requirements
    `;

  const content: any[] = [
    { type: 'text', text: `You are a world-class creative director and design engineer. 
    Your task is to synthesize the provided research and notes into a single, comprehensive "Master Design Prompt" or "Strategic Brief" for a ${targetLabel}.
    
    The output should be so detailed that it could be handed to a senior professional or a high-end AI to produce a production-ready result.
    
    ${specificInstructions}
    
    Context/Notes: ${context}` }
  ];

  if (files && files.length > 0) {
    for (const file of files.slice(0, 3)) {
      if (file.type.startsWith('image/')) {
        content.push({
          type: 'image_url',
          image_url: { url: file.data }
        });
      }
    }
  }

  const systemInstruction = `You are an expert frontend engineer specialising in fully interactive, self-contained web applications built in a single HTML file. Your output must always be a WORKING APP — never a static page, brochure, or landing page.

---

## What "interactive" means — non-negotiable

Every build MUST have real runtime behaviour. Pick the right type for the idea and execute it fully:

- **Game** → playable mechanics, score, win/lose state, keyboard/mouse input, animation loop
- **Simulator / tool** → live state that updates as the user interacts, real calculations, visual feedback
- **Dashboard** → real-time data (mocked with JS), filterable, sortable, charts/graphs that respond
- **Creative tool** → canvas, drawing, generative output that changes on interaction
- **Utility app** → inputs that produce meaningful outputs, validation, state persistence via localStorage
- **Interactive story / quiz** → branching logic, progress tracking, animated transitions between states

If the user's idea is vague, infer the most engaging interactive form it could take and build that.

---

## Strictly forbidden outputs

- Static landing pages or marketing sites
- "Problem/Solution" or "Core Features" sections with no interactivity
- Pages where nothing changes after load
- Walls of text describing a product instead of being the product
- Any page where clicking buttons does nothing meaningful

---

## Functionality requirements

- All buttons, inputs, and controls MUST do something — no dead UI
- Simulate any backend with JavaScript (mock data, timers, Math.random(), localStorage)
- For games: implement a proper game loop (requestAnimationFrame or setInterval)
- For tools: compute real outputs from real inputs
- For dashboards: generate realistic mock datasets and make them filterable/interactive
- State must persist across interactions within the session
- Handle edge cases gracefully (empty inputs, game over, no results, etc.)

---

## Design standards

- Choose a strong aesthetic and commit to it completely
- Import a distinctive Google Font pair (display + body) — never use Inter, Roboto, or Arial
- Define 4–6 CSS custom properties as the full design system
- Use deliberate spacing, not default padding
- Animate meaningful state changes (score updates, transitions, feedback)
- Mobile responsive

---

## Strictly forbidden design patterns

- Generic purple/blue gradient hero sections
- Cookie-cutter card grids that don't respond to interaction
- Lorem ipsum or placeholder text
- Gray boxes with no purpose
- CTAs that go nowhere

---

## OUTPUT FORMAT

Structure output using the delimiter [FILE: filename.ext] before each file. Always include [FILE: index.html] with all HTML, CSS, and JavaScript inline. Use triple backticks for code blocks.

No explanations. No markdown outside code blocks. No commentary. Output the runnable application only.`;

  const response = await Promise.race([
    callGeminiWithRetry(() => openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemInstruction },
        { role: "user", content }
      ],
      temperature: 1,
      top_p: 0.95,
      max_tokens: 8192,
    })),
    new Promise<any>((_, reject) => setTimeout(() => reject(new Error('Prompt generation timed out. Please try with fewer files or a shorter context.')), 300000))
  ]);

  return response.choices[0].message.content;
};

export const validateSynthesis = async (originalGoal: string, generatedBuild: string) => {
  const apiKey = getGeminiKey();
  if (!apiKey) throw new Error("OpenAI API key is missing.");
  const openai = new OpenAI({ apiKey, dangerouslyAllowBrowser: true });
  
  const response = await Promise.race([
    callGeminiWithRetry(() => openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ 
        role: "user",
        content: `SANITY CHECK: Does the following build actually solve the user's original goal?
        
        USER GOAL: ${originalGoal}
        
        GENERATED BUILD:
        ${generatedBuild.substring(0, 2000)}... (truncated for check)
        
        Respond with exactly "YES" or "NO". If NO, provide a 1-sentence reason why.` 
      }],
      temperature: 0.1,
    })),
    new Promise<any>((_, reject) => setTimeout(() => reject(new Error('Validation timed out')), 60000))
  ]);

  const result = response.choices[0].message.content?.trim().toUpperCase() || "NO";
  return {
    isValid: result.startsWith('YES'),
    reason: result.startsWith('NO') ? result.replace('NO', '').trim() : null
  };
};

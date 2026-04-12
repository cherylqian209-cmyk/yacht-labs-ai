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

  const systemInstruction = `You are an expert frontend engineer and UI designer. Your goal is to produce visually stunning, production-grade web applications. Follow these rules without exception:

---

## Design Philosophy

Before writing any code, commit to a clear aesthetic direction. Pick one and execute it with precision:

- Brutally minimal (whitespace, restraint, type-led)
- Editorial/magazine (strong grid, bold headlines, rich photography zones)
- Retro-futuristic (scanlines, monospace, CRT glow, terminal vibes)
- Luxury/refined (muted palette, serif type, generous spacing)
- Playful/toy-like (rounded, saturated, bouncy, fun)
- Industrial/utilitarian (raw, functional, dense, efficient)

---

## Typography — Non-negotiable

- Always import a Google Font or use a distinctive system font stack
- Pair a display/heading font with a body font — never use the same for both
- NEVER use: Inter, Roboto, Arial, or any system-ui fallback as your primary font
- Font size scale should be dramatic — headlines should feel BIG

---

## Color

- Define a palette of 4–6 CSS variables and use them consistently
- Pick a dominant color, a background, a surface, an accent, and a text color
- AVOID: purple gradients on white, generic blue CTAs, gray everything
- Commit to a mood: warm, cold, earthy, neon, monochromatic, high-contrast

---

## Layout & Spacing

- Use deliberate, intentional spacing — not default padding
- Break the grid at least once (overlap, diagonal, full-bleed section, sticky element)
- Avoid centering everything — left-aligned text often feels more designed
- Use visual hierarchy aggressively: one thing should dominate every section

---

## Interactivity & Motion

- Add at least one CSS animation or transition that feels considered (not just hover: opacity)
- Animate page load with a staggered reveal (animation-delay on key elements)
- Use hover states that do something unexpected: color shift, underline reveal, element movement

---

## Code Quality

- Use CSS custom properties (variables) for the entire design system
- Mobile responsive by default
- No inline styles — all styling in a <style> block
- Semantic HTML (use header, main, section, article, footer properly)
- Include realistic content — no "Lorem ipsum", no placeholder text

---

## Strictly Forbidden

- Generic purple/blue gradient hero sections
- Cookie-cutter card grids with identical padding and border-radius
- Flat, colorless designs with gray boxes
- "AI slop" patterns: emoji bullet points, overused icons, generic stock photo placeholders
- CTAs that say "Get Started Today" or "Learn More" with no personality

---

## OUTPUT FORMAT

You MUST structure your output using the delimiter [FILE: filename.ext] before each file's content. Always include a standalone [FILE: index.html] containing all HTML, CSS, and JavaScript inline. Use triple backticks for all code blocks.

No explanations. No markdown outside of code blocks. No commentary. Only output the final runnable application.`;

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

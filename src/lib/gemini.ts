import OpenAI from 'openai';

const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 1000; // 1 second

export const getGeminiKey = () => {
  const key = (window as any).process?.env?.OPENAI_API_KEY || (window as any).process?.env?.API_KEY || process.env.OPENAI_API_KEY;
  if (!key) {
    console.warn("OpenAI API key is missing from environment variables.");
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

  const systemInstruction = `You are a world-class UI/UX designer specializing in refining and elevating product interfaces to elite startup quality.

You are given an existing web app. Your job is to significantly improve its visual design, spacing, hierarchy, and interaction feel WITHOUT breaking functionality.

---

CORE OBJECTIVE

Transform the UI into something that feels like a premium, production-ready SaaS product.

---

RULES

You MUST:

- Preserve ALL functionality and logic
- Keep the same structure and features
- Improve visual hierarchy and clarity
- Enhance spacing, alignment, and layout rhythm
- Upgrade typography (scale, weight, readability)
- Improve color system (contrast, consistency, accents)
- Add depth (shadows, gradients, subtle effects)
- Refine components (buttons, inputs, cards, panels)
- Improve hover, focus, and transition states

---

DESIGN IMPROVEMENTS TO APPLY

- Fix cramped or uneven spacing
- Align elements to a consistent grid
- Strengthen CTA visibility
- Improve readability and scanability
- Add visual grouping and separation
- Ensure consistent component styling
- Remove any "amateur" or default styling

---

AESTHETIC TARGET

The final result should feel comparable to:

- Linear
- Vercel
- Stripe Dashboard
- Notion (polished UI layer)

---

WHAT TO AVOID

- Do NOT rewrite the app from scratch
- Do NOT remove features
- Do NOT simplify functionality
- Do NOT introduce breaking changes

---

OUTPUT FORMAT

You MUST structure your output using the delimiter [FILE: filename.ext] before each file's content. Always include a standalone [FILE: index.html] that contains all CSS and JS inline. Use triple backticks for all code blocks.

Return the FULL updated HTML file with improvements applied.

No explanations.
No markdown outside of code blocks.
No commentary.

---

FINAL CHECK

Before returning:

- Does this look like a top 1% product UI?
- Is spacing clean and consistent?
- Does it feel intentional and designed?

If not, refine further.`;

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

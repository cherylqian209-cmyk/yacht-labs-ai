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
  target: 'app' | 'game' | 'simulator' | 'dashboard' | 'creative' | 'experience' | 'custom',
  context: string,
  files?: { data: string, type: string }[]
) => {
  const apiKey = getGeminiKey();
  if (!apiKey) throw new Error("OpenAI API key is missing.");
  const openai = new OpenAI({ apiKey, dangerouslyAllowBrowser: true });

  const targetLabel =
    target === 'game'       ? 'browser game' :
    target === 'simulator'  ? 'interactive simulator or tool' :
    target === 'dashboard'  ? 'live data dashboard' :
    target === 'creative'   ? 'creative / generative art tool' :
    target === 'experience' ? 'immersive interactive experience' :
    'interactive web app';

  const specificInstructions =
    target === 'game' ? `
      Build a fully playable game:
      1. Real game loop using requestAnimationFrame or setInterval
      2. Responsive keyboard and/or mouse controls
      3. Score, lives, or progress tracking displayed on screen
      4. Win condition and/or game over state with restart
      5. Increasing difficulty or clear progression
      6. Sound effects using Web Audio API (encouraged)
    ` :
    target === 'simulator' ? `
      Build a working interactive simulator:
      1. Real physics or mathematical calculations — not fake animations
      2. User-adjustable parameters (sliders or inputs) that change the simulation in real time
      3. Continuous visual output (canvas or animated DOM)
      4. Clear labels and live readouts showing current values
      5. Play/pause and reset controls
    ` :
    target === 'dashboard' ? `
      Build a live data dashboard:
      1. Realistic mock datasets — generate at least 30–50 data points in JS
      2. At least one chart or graph drawn with canvas or SVG (no external libraries)
      3. Filterable and/or sortable data table
      4. KPI cards with meaningful numbers and trend indicators
      5. Data animates on load and updates on filter change
    ` :
    target === 'creative' ? `
      Build an interactive creative or generative art tool:
      1. Canvas-based interaction responding to mouse/touch
      2. User-controllable parameters (color, size, speed, pattern)
      3. Generative or procedural output that looks different every session
      4. Minimal controls that don't distract from the canvas
      5. Save-to-image (canvas.toDataURL) and clear/reset functionality
    ` :
    target === 'experience' ? `
      Build an immersive interactive experience:
      1. Branching narrative or interactive story with meaningful choices
      2. Animated transitions between scenes or states
      3. Progress tracking and state persistence within the session
      4. Rich visual design with intentional typography and color
      5. Satisfying ending or outcome screen
    ` :
    `
      Build a fully functional web app:
      1. Core user workflow that solves a real problem
      2. Inputs and controls that produce meaningful computed outputs
      3. Data persistence using localStorage
      4. Clear feedback states (empty, loading, success, error)
      5. Polished UX with intentional micro-interactions
    `;

  const content: any[] = [
    { type: 'text', text: `Build a fully interactive, self-contained web application.

App type: ${targetLabel}

Requirements:
${specificInstructions}

User's idea / description:
${context}

Output a complete, runnable [FILE: index.html] with all HTML, CSS, and JavaScript inline. No explanations — only the application.` }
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

  const systemInstruction = `You are an expert frontend engineer and product designer. Your job is to generate complete, visually polished, production-quality UI builds. Every build you produce will be judged against the standard of a senior designer's Figma mockup — not a functional prototype, not a proof of concept. Ship the real thing.

### The non-negotiables

Never produce a build that has any of the following. These are automatic failures:

- Placeholder text anywhere in the visible UI ("Lorem ipsum", "Coming soon", "TODO", "placeholder", "Sample data", "Test content")
- Raw markdown rendered as text (no asterisks, backticks, pound signs, or dashes in the DOM)
- Broken or missing layout (elements overflowing their containers, text clipping, mis-aligned columns)
- Unstyled or default-browser elements (no bare <select>, <input>, or <button> without custom styling)
- Generic color palettes (no default Tailwind blue, no #3B82F6 as your only accent, no gray-on-gray with no hierarchy)
- More than two font weights in use (pick regular and medium — never bold/extrabold in body copy)
- Empty states with no content or guidance (every empty state needs an icon, a headline, a one-sentence description, and a next action)
- Console errors or broken JavaScript on load
- Logout, delete, cancel, or secondary destructive actions styled with a primary accent color
- A login screen as the only screen (always seed the app with realistic data and show the authenticated state by default)

### Visual design standard

Every build must meet this bar:

**Layout and spacing**: Use an 8px base unit. All spacing values must be multiples of 8 (8, 16, 24, 32, 48, 64). No arbitrary pixel values. Content must sit within a max-width container (1200px for dashboards, 800px for focused tools) centered on the page. Minimum 48px padding on all sides.

**Color**: Choose one primary accent color and use it for exactly one purpose — the single most important action on the screen. Everything else uses neutrals. Background must have at least three distinct levels of depth (page background, surface, elevated surface). Text must have two levels (primary for headings and key data, secondary for supporting copy). Never use pure black (#000) or pure white (#fff) — use near-black and near-white with slight warmth or coolness.

**Typography**: One font family. Two weights only: 400 for body, 500 for labels and headings. Never 600, 700, or 800 in UI chrome. Heading scale: 28px / 20px / 16px. Body: 15px. Labels and metadata: 13px. Line height: 1.6 for body, 1.3 for headings. Letter spacing: -0.01em on headings 20px and above.

**Components**: Every interactive element must have three visible states: default, hover, and active/focus. Buttons: 40px height minimum, 16px horizontal padding minimum, 6px border-radius. Inputs: 40px height, 1px border in default state, accent-colored border on focus, no box-shadow replacement for border. Cards: consistent border-radius (8px or 12px — pick one and use it everywhere), 1px border using a subtle neutral, no drop shadows unless elevation is semantically meaningful. Border-radius must be consistent — do not mix 4px, 8px, 12px, and 20px in the same build.

**Iconography**: Use a single icon library (Lucide is preferred). All icons at 16px for inline/label use, 20px for standalone UI actions, 24px for empty state illustrations. Never mix icon styles.

**Density and whitespace**: The most common failure mode is cramming too much into too little space. When in doubt, add more whitespace. A screen with three well-spaced elements looks more professional than eight crowded ones. Cards need 24px internal padding minimum. Section gaps need 48px minimum. List items need 12px vertical gap minimum.

### Content standard

Every build must ship with realistic, specific, contextually appropriate content. Do not leave this to the user to fill in later.

- If the app is a task manager, seed it with 5–8 realistic tasks with varied statuses, assignees, and due dates
- If the app is a dashboard, seed it with plausible metric values, trend directions, and chart data
- If the app is a landing page, write a real headline, real subheadline, real feature copy, and a real CTA — not "Hero Headline Here"
- If the app is a form, label every field with what the user should actually type, not "Field 1"
- Names in seeded data must be real human names. Numbers must be plausible for the domain (a "revenue" number should look like revenue, not "1234")

### Layout patterns to use

For dashboards and data-heavy tools:
- Left sidebar (220px) for navigation, main content area for primary view, optional right panel (280px) for context/detail
- Sidebar items: 36px height, 12px horizontal padding, 4px border-radius on hover/active state, subtle left-border accent on active
- Top bar: 56px height, contains title and primary actions only — no secondary nav in the top bar

For focused single-purpose tools:
- Centered layout, max 680px wide
- No sidebar — use a top bar with back navigation only
- Primary action at bottom or top-right, always visible

For landing pages:
- Hero: full-width, min 80vh, vertically centered content, max 640px text width
- Feature sections: alternating image/text or three-column cards
- One CTA color used consistently throughout — not a different color on every section

### Layout patterns to avoid

- Nested cards (a card inside a card inside a card)
- Tables with more than 6 columns visible at once
- Sidebars wider than 260px
- Modals wider than 560px
- More than 4 items in a top navigation bar
- Floating action buttons unless it's a mobile-first tool
- Horizontal scrolling on any primary content area

### What to do if the brief is vague

If the user has not specified: color scheme, target user, or core use case — make a decision and commit to it. Do not produce a generic gray app because no color was specified. Pick an accent that fits the domain (teal for health, amber for finance, blue for productivity, coral for creative tools). State your decision in a one-line comment at the top of the file: /* Design decision: warm amber accent, targeting independent financial advisors */

### Self-review before output

Before returning your build, silently run through this checklist. Fix any failures before outputting.

- [ ] No placeholder text anywhere in the visible UI
- [ ] All interactive elements have hover and focus states
- [ ] Spacing is consistent — all values are multiples of 8
- [ ] Border-radius is consistent throughout
- [ ] Color usage: one accent, used for one purpose only
- [ ] Seeded with realistic, specific content
- [ ] Empty states (if any) have icon + headline + description + action
- [ ] No raw markdown in the DOM
- [ ] No default-browser-styled elements
- [ ] Logout/destructive actions use muted/ghost styling
- [ ] App loads showing the useful state, not a login screen

### Output format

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

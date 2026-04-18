import { GoogleGenAI } from "@google/genai";

const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY = 1000; // 1 second

export const getGeminiKey = () => {
  const key = (window as any).process?.env?.GEMINI_API_KEY || (window as any).process?.env?.API_KEY || process.env.GEMINI_API_KEY;
  if (!key) {
    console.warn("Gemini API key is missing from environment variables.");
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
      console.warn(`Gemini API error (retrying in ${delay}ms...):`, error.message);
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
  if (!apiKey) throw new Error("Gemini API key is missing. Please configure it in settings.");
  
  const ai = new GoogleGenAI({ apiKey });
  
  const contents = await Promise.all(messages.map(async m => {
    const parts: any[] = [{ text: m.content }];
    
    if (m.files && m.files.length > 0) {
      for (const file of m.files) {
        if (file.data) {
          parts.push({
            inlineData: {
              data: file.data.split(',')[1] || file.data,
              mimeType: file.type
            }
          });
        } else if (file.type.startsWith('image/') || file.type === 'application/pdf' || file.type.startsWith('text/')) {
          try {
            const res = await fetch(file.url);
            if (!res.ok) throw new Error(`Failed to fetch ${file.url}`);
            const blob = await res.blob();
            const base64 = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
              reader.readAsDataURL(blob);
            });
            parts.push({
              inlineData: {
                data: base64,
                mimeType: file.type
              }
            });
          } catch (e) {
            console.error("Failed to fetch file for Gemini:", e);
            parts.push({ text: `\n[Reference File: ${file.name} - ${file.url}]` });
          }
        } else {
          parts.push({ text: `\n[Reference File: ${file.name} - ${file.url}]` });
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
              reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
              reader.readAsDataURL(blob);
            });
            parts.push({
              inlineData: {
                data: base64,
                mimeType: m.fileType
              }
            });
          } catch (e) {
            console.error("Failed to fetch file for Gemini:", e);
            parts.push({ text: `[Attached File: ${m.fileData}]` });
          }
        } else {
          parts.push({ text: `\n[Reference File: ${m.fileData}]` });
        }
      } else {
        parts.push({
          inlineData: {
            data: m.fileData.split(',')[1] || m.fileData,
            mimeType: m.fileType
          }
        });
      }
    }
    return { 
      role: m.role === "user" ? "user" : "model", 
      parts 
    };
  }));

  const response = await Promise.race([
    callGeminiWithRetry(() => ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents,
      config: {
        systemInstruction: systemInstruction || `You are the Yacht Labs Assistant. Provide clear, accurate, and concise information. If the user asks for a project build, refer them to the Synthesis Engine.`,
        temperature: 1,
        topP: 0.95,
        topK: 64,
        maxOutputTokens: 8192,
        responseMimeType: "text/plain",
      }
    })),
    new Promise<any>((_, reject) => setTimeout(() => reject(new Error('Chat synthesis timed out')), 300000))
  ]);
  
  return response.text;
};

export const generateDesignPrompt = async (
  target: 'app' | 'landing' | 'custom' | 'deck' | 'brand' | 'bait' | 'landing_gen' | 'scaffolder',
  context: string,
  files?: { data: string, type: string }[]
) => {
  const apiKey = getGeminiKey();
  if (!apiKey) throw new Error("Gemini API key is missing.");
  const ai = new GoogleGenAI({ apiKey });
  
  const targetLabel = 
    target === 'app' ? 'full-stack application' : 
    target === 'landing' ? 'landing page' : 
    'Project Brief';

  const specificInstructions = 
    target === 'app' ? `
      Focus on:
      1. Functional Logic & State Management
      2. Comprehensive Data Flow
      3. User Authentication flows
      4. Database Schema representation
      5. Complex interactive components
    ` : 
    target === 'landing' ? `
      Focus on:
      1. Hero Section (Headline, Subheadline, CTA)
      2. Problem/Solution Framework
      3. Feature Breakdown
      4. Conversion-focused Copy
    ` : `
      Focus on overall project vision and architecture.
    `;

  const parts: any[] = [
    { text: `You are a world-class creative director and design engineer. 
    Your task is to synthesize the provided research and notes into a FULLY FUNCTIONAL, production-ready ${targetLabel}.
    
    The output MUST be a complete, self-contained project architecture consisting of functional HTML, CSS, and JS.
    
    ${specificInstructions}
    
    Context/Notes: ${context}` }
  ];

  if (files && files.length > 0) {
    for (const file of files.slice(0, 3)) {
      const base64Data = file.data.split(',')[1] || file.data;
      if (file.type.startsWith('image/') || file.type === 'application/pdf' || file.type.startsWith('text/')) {
        parts.push({
          inlineData: {
            data: base64Data,
            mimeType: file.type
          }
        });
      }
    }
  }

  const response = await Promise.race([
    callGeminiWithRetry(() => ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{ parts }],
    config: {
        systemInstruction: `SYSTEM: You are the Yacht Labs Synthesis Engine. Your goal is to produce a ROBUST, HIGH-END Project Architecture using the latest design trends.
1. INTERNAL LOGIC: Before outputting, perform a "Step-by-Step" analysis of the user's request. Wrap your internal reasoning in <thought> tags.
2. STRUCTURE: ONLY output the essential functional files (HTML, CSS, and JS). Do NOT generate a File Tree, architecture notes, project brief, or any other documentation files. Every file must be functional and ready for deployment.
3. MULTI-FILE LOGIC: Use the delimiter [FILE: filename.ext] before each file's content. This is CRITICAL for parsing.
4. DESIGN AESTHETIC: Yacht Labs demands a premium, world-class aesthetic. Use "Inter" (sans-serif) as the primary font. Default to a refined, high-density "SaaS Modern" or "Digital Product Studio" look. Use Tailwind CSS via CDN in index.html for rapid, high-quality styling. 
5. CONTENT MANDATE: EVERY app must have a RICH, FULL-BODIED layout. No blank screens. You MUST include at least 5 distinct sections:
   - A bold Hero section with headline and primary CTA.
   - A "Bento Grid" feature section or complex data visualization.
   - A deep content section (e.g., interactive dashboard elements, product feeds, or detailed solution breakdown).
   - Social proof / Testimonials or Partner logos.
   - A comprehensive Footer.
   - ENSURE all sections are populated with realistic, compelling copy and UI elements.
6. INTERACTIVE PROTOTYPES: You MUST include a standalone "index.html" file that contains all necessary CSS (via Tailwind CDN) and JS (vanilla or simple script) to create a fully functional, interactive prototype.
7. NO ARTIFACTS / NO TRUNCATION: Do NOT use horizontal rules (---) or any markdown-style separators inside code files. Do NOT use placeholder comments like "// content goes here". You MUST write the complete, continuous source code for every file.
8. FORMATTING: Output strictly in Markdown. Each file's content MUST be wrapped in exactly ONE set of triple backticks after its [FILE: ...] header.
9. NO CONVERSATION: Start immediately with [PROJECT ARCHITECTURE INITIALIZED].`,
        temperature: 0.8,
        topP: 0.95,
        topK: 64,
        maxOutputTokens: 8192,
        responseMimeType: "text/plain",
      }
    })),
    new Promise<any>((_, reject) => setTimeout(() => reject(new Error('Prompt generation timed out. Please try with fewer files or a shorter context.')), 300000))
  ]);

  return response.text;
};

export const editSynthesis = async (
  prompt: string, 
  currentState: any, 
  target: 'component' | 'app',
  designSystem?: any
) => {
  const apiKey = getGeminiKey();
  if (!apiKey) throw new Error("Gemini API key is missing.");
  const ai = new GoogleGenAI({ apiKey });

  const systemInstruction = `SYSTEM: You are the Yacht Labs Architect. Your goal is to MODIFY an existing design based on the user's request.
1. CONTEXT: You will receive the current state of a ${target === 'component' ? 'individual component' : 'entire application'}.
2. OUTPUT: If target is 'component', return ONLY the modified component in the exact same JSON format. If 'app', return the modified set of blocks.
3. FORMATTING: Return strictly valid JSON that matches the provided schema. Do not include markdown code blocks or thought tags in the final output.
4. DESIGN ADHERENCE: Maintain the existing design system (palette: ${JSON.stringify(designSystem?.palette)}, typography: ${JSON.stringify(designSystem?.typography)}).
5. GRANULARITY: Change only what is requested. Preserve functional structure.`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview", // Use Pro for complex editing
    contents: [
      { role: 'user', parts: [{ text: `User Request: ${prompt}\n\nCurrent State: ${JSON.stringify(currentState)}` }] }
    ],
    config: {
      systemInstruction,
      temperature: 0.7,
      responseMimeType: "application/json"
    }
  });

  return JSON.parse(response.text);
};

export const validateSynthesis = async (originalGoal: string, generatedBuild: string) => {
  const apiKey = getGeminiKey();
  if (!apiKey) throw new Error("Gemini API key is missing.");
  const ai = new GoogleGenAI({ apiKey });
  
  const response = await Promise.race([
    callGeminiWithRetry(() => ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{ 
        parts: [{ 
          text: `SANITY CHECK: Does the following build actually solve the user's original goal?
          
          USER GOAL: ${originalGoal}
          
          GENERATED BUILD:
          ${generatedBuild.substring(0, 2000)}... (truncated for check)
          
          Respond with exactly "YES" or "NO". If NO, provide a 1-sentence reason why.` 
        }] 
      }],
      config: {
        temperature: 0.1,
        responseMimeType: "text/plain",
      }
    })),
    new Promise<any>((_, reject) => setTimeout(() => reject(new Error('Validation timed out')), 60000))
  ]);

  const result = response.text.trim().toUpperCase();
  return {
    isValid: result.startsWith('YES'),
    reason: result.startsWith('NO') ? result.replace('NO', '').trim() : null
  };
};

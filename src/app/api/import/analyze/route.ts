import { NextResponse } from 'next/server';
import { requestChatCompletion } from '@/lib/think-api';
import fs from 'fs';
import path from 'path';

function loadSystemPrompt(): string {
  try {
    const promptPath = path.join(process.cwd(), 'prompts', 'import-analyzer.system.md');
    return fs.readFileSync(promptPath, 'utf-8');
  } catch {
    return 'You are Yacht Labs Import Analyst. Analyze the provided project and return a JSON upgrade plan with fields: projectName, detectedStack, summary, uiIssues, backendIssues, featureSuggestions, upgradeRoadmap, rebuildBrief. Output ONLY valid JSON.';
  }
}

type SourceType = 'github' | 'replit' | 'lovable' | 'unknown';

function detectSource(url: string): SourceType {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (host === 'github.com' || host === 'www.github.com') return 'github';
    if (host === 'replit.com' || host === 'www.replit.com') return 'replit';
    if (host === 'lovable.dev' || host === 'lovable.app' || host === 'www.lovable.dev') return 'lovable';
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

async function fetchGitHubContent(url: string): Promise<string> {
  const u = new URL(url);
  const parts = u.pathname.split('/').filter(Boolean);
  if (parts.length < 2) throw new Error('Invalid GitHub URL: provide a full repo URL like https://github.com/owner/repo');

  const owner = parts[0];
  const repo = parts[1];

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'yacht-labs-ai-import/1.0',
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) headers['Authorization'] = `Bearer ${token}`;

  // Repo metadata
  const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers });
  if (!repoRes.ok) {
    const body = await repoRes.text().catch(() => '');
    throw new Error(`GitHub API error ${repoRes.status}: ${body || repoRes.statusText}`);
  }
  const repoData = await repoRes.json() as {
    description: string | null;
    language: string | null;
    stargazers_count: number;
    topics: string[];
  };

  // Root directory listing
  const contentsRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/`, { headers });
  const contents = contentsRes.ok ? (await contentsRes.json() as { name: string; type: string }[]) : [];
  const fileNames = Array.isArray(contents) ? contents.map((f) => f.name) : [];

  // README
  let readmeContent = '';
  const readmeFile = fileNames.find((f) => f.toLowerCase().startsWith('readme'));
  if (readmeFile) {
    const readmeRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${readmeFile}`, { headers });
    if (readmeRes.ok) {
      const readmeData = await readmeRes.json() as { content?: string };
      if (readmeData.content) {
        readmeContent = Buffer.from(readmeData.content, 'base64').toString('utf-8').slice(0, 3000);
      }
    }
  }

  // package.json
  let packageContent = '';
  if (fileNames.includes('package.json')) {
    const pkgRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/package.json`, { headers });
    if (pkgRes.ok) {
      const pkgData = await pkgRes.json() as { content?: string };
      if (pkgData.content) {
        packageContent = Buffer.from(pkgData.content, 'base64').toString('utf-8').slice(0, 2000);
      }
    }
  }

  // Key entry-point files
  let mainContent = '';
  const entryFiles = ['index.html', 'index.js', 'index.ts', 'src/App.tsx', 'src/main.tsx', 'app/page.tsx', 'pages/index.tsx'];
  for (const entryFile of entryFiles) {
    try {
      const entryRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${entryFile}`, { headers });
      if (entryRes.ok) {
        const entryData = await entryRes.json() as { content?: string };
        if (entryData.content) {
          mainContent += `\n--- ${entryFile} ---\n` + Buffer.from(entryData.content, 'base64').toString('utf-8').slice(0, 1500);
          if (mainContent.length > 4000) break;
        }
      }
    } catch {
      // skip inaccessible files
    }
  }

  return `PROJECT: ${owner}/${repo}
DESCRIPTION: ${repoData.description || 'No description provided'}
PRIMARY LANGUAGE: ${repoData.language || 'Unknown'}
GITHUB STARS: ${repoData.stargazers_count}
TOPICS: ${(repoData.topics || []).join(', ') || 'none'}
ROOT FILES: ${fileNames.join(', ')}

README:
${readmeContent || '(no README found)'}

PACKAGE.JSON:
${packageContent || '(no package.json found)'}

KEY SOURCE FILES:
${mainContent || '(no source files fetched)'}`.trim();
}

async function fetchPageContent(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; yacht-labs-import/1.0)' },
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) throw new Error(`Failed to fetch page (${res.status}): ${res.statusText}`);

  const html = await res.text();
  const text = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 5000);

  return `URL: ${url}\nSOURCE TYPE: ${detectSource(url)}\nPAGE CONTENT:\n${text}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const { url } = body as { url?: string };

    if (!url || typeof url !== 'string' || !url.trim()) {
      return NextResponse.json(
        { ok: false, error: { code: 'INVALID_REQUEST', message: 'url is required' } },
        { status: 400 }
      );
    }

    const normalizedUrl = url.trim().startsWith('http') ? url.trim() : `https://${url.trim()}`;
    const sourceType = detectSource(normalizedUrl);

    let projectContent: string;
    if (sourceType === 'github') {
      projectContent = await fetchGitHubContent(normalizedUrl);
    } else {
      projectContent = await fetchPageContent(normalizedUrl);
    }

    const systemPrompt = loadSystemPrompt();
    const userMessage = `Analyze this project and return a JSON upgrade plan:\n\n${projectContent}`;

    const rawResponse = await requestChatCompletion({
      messages: [{ role: 'user', content: userMessage }],
      systemInstruction: systemPrompt,
    });

    // Strip markdown fencing if the LLM wrapped the JSON
    const cleaned = rawResponse.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    let analysis: unknown;
    try {
      analysis = JSON.parse(cleaned);
    } catch {
      return NextResponse.json(
        { ok: false, error: { code: 'PARSE_ERROR', message: 'Analysis returned unparseable content', raw: rawResponse.slice(0, 500) } },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, sourceType, analysis });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Analysis failed';
    const status = message.includes('GitHub API error 404') ? 404 : 502;
    return NextResponse.json(
      { ok: false, error: { code: 'ANALYSIS_FAILED', message } },
      { status }
    );
  }
}

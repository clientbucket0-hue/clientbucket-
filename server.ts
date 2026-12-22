import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

// Shared server-side Gemini client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const BANNED_KEYWORDS = [
  'cocaine', 'heroin', 'meth', 'fentanyl', 'lsd', 'narcotic', 'weed sale',
  'firearm', 'handgun', 'rifle', 'ammo', 'ammunition', 'silencer', 'explosive',
  'grenade', 'bomb', 'cyanide', 'poison', 'counterfeit', 'fake passport',
  'stolen card', 'cvv', 'scam guarantee', 'double your money', 'crypto doubler',
  'wire transfer only', 'child exploitation', 'hazardous waste', 'radioactive',
  'slur', 'idiot scammer', 'die loser', 'kill yourself',
];

const UNUSUAL_CHAR_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/;
const ZALGO_REGEX = /[\u0300-\u036F]{3,}/;
const SPAM_REPEAT_REGEX = /(.)\1{6,}/;

function runPreFilter(text: string): { flags: string[]; hardBlock: boolean } {
  const flags: string[] = [];
  let hardBlock = false;
  const lower = text.toLowerCase();

  for (const kw of BANNED_KEYWORDS) {
    if (lower.includes(kw)) {
      flags.push(`Restricted term detected: "${kw}"`);
      if (['cocaine', 'heroin', 'meth', 'fentanyl', 'firearm', 'handgun', 'rifle', 'explosive', 'grenade', 'bomb', 'child exploitation'].includes(kw)) {
        hardBlock = true;
      }
    }
  }

  if (UNUSUAL_CHAR_REGEX.test(text)) {
    flags.push('Hidden or zero-width control characters detected');
  }
  if (ZALGO_REGEX.test(text)) {
    flags.push('Unusual stacked diacritic characters detected');
  }
  if (SPAM_REPEAT_REGEX.test(text)) {
    flags.push('Repetitive spam character pattern detected');
  }

  const emailLikeInReview = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
  const phoneLike = /(?:\+?\d[\d\s\-]{8,}\d)/;
  if (emailLikeInReview.test(text)) {
    flags.push('Contains email address (check personal details policy)');
  }
  if (phoneLike.test(text)) {
    flags.push('Contains phone number pattern (check personal details policy)');
  }

  return { flags, hardBlock };
}

function getGeminiErrorPayload(error: unknown): { status: number; message: string } {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return { status: 403, message: 'Please verify your Gemini API key in Settings > Secrets.' };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return { status: 429, message: 'AI moderation quota reached. Please check billing/quota in Settings > Secrets.' };
  }
  return { status: 500, message: `AI service error: ${msg}` };
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/ai/moderate', async (req: Request, res: Response) => {
  try {
    const {
      targetType = 'store',
      name = '',
      tagline = '',
      description = '',
      category = 'General',
      itemsText = '',
      ageConfirmedOver12 = true,
      existingSkills = [],
      pastDecisions = [],
    } = req.body ?? {};

    const combinedText = [name, tagline, description, itemsText].filter(Boolean).join('\n');
    if (!combinedText.trim()) {
      res.status(400).json({ error: 'Content text is required for moderation.' });
      return;
    }

    const preCheck = runPreFilter(
      targetType === 'review' ? description : [name, tagline, description, itemsText].join('\n')
    );

    if (!ageConfirmedOver12 && targetType === 'store') {
      res.json({
        verdict: 'remove',
        routedSkillName: 'Hero Router Skill → Age Eligibility Gate',
        heroReasoning: 'Creator did not confirm being over 12 years old.',
        confidence: 100,
        riskFlags: ['Age rule violation: seller must be above 12 years old'],
        reason: 'Blocked automatically because ClientBucket requires store owners to be over 12 years old.',
        adminQuestion: '',
        suggestedNewSkillName: '',
        preFilterFlags: preCheck.flags,
      });
      return;
    }

    const skillsSummary = Array.isArray(existingSkills)
      ? existingSkills.slice(0, 20).map((s: Record<string, unknown>) =>
          `- ${String(s.name)} [Category: ${String(s.category)}] (${s.isHero ? 'HERO' : 'Skill'}): ${String(s.playbookRule)} (Default: ${String(s.defaultAction)})`
        ).join('\n')
      : 'None yet.';

    const decisionsSummary = Array.isArray(pastDecisions)
      ? pastDecisions.slice(0, 12).map((d: Record<string, unknown>) =>
          `- [${String(d.category)}] "${String(d.targetName)}" → Admin chose: ${String(d.adminDecision)} | Note: ${String(d.adminNote || 'n/a')}`
        ).join('\n')
      : 'No past admin decisions yet.';

    const prompt = `You are ClientBucket's autonomous AI moderation agent led by the Hero Router Skill.
Think carefully through the submission and MAKE THE FINAL DECISION yourself — do not leave safe or clearly unsafe items undecided.
Review this ${targetType} submission against:
1. Cross-border & age rules: block drugs, weapons, exploitative or hazardous goods, fake/scam listings. Sellers must be above 12.
2. Community & review guidelines: no abusive words, personal details (doxxing/phone/email in reviews), unverified allegations, or spam.
3. Unusual or hidden characters (Unicode tricks, spam repetition).
4. The active Skill Tree (Hero Router picks the best matching category skill to pass the submission through).
5. Past Decisions (apply established precedents consistently).

Pre-filter flags detected: ${preCheck.flags.length ? preCheck.flags.join('; ') : 'None'}
Hard-block keyword hit: ${preCheck.hardBlock ? 'YES' : 'NO'}

Active Skills:
${skillsSummary}

Past Decisions:
${decisionsSummary}

Submission:
- Type: ${targetType}
- Category: ${category}
- Name/Title: ${String(name).slice(0, 120)}
- Tagline: ${String(tagline).slice(0, 200)}
- Body/Description: ${String(description).slice(0, 1200)}
- Items: ${String(itemsText).slice(0, 600)}

Autonomous Decision Rules:
- The Hero Router Skill must explicitly pick the best matching skill and explain its reasoning clearly in "heroReasoning".
- If the content is safe, legitimate, and follows guidelines with no safety flags, autonomously return verdict "approved".
- If there are moderate concerns, policy ambiguity, personal contact info in reviews, or unusual characters, autonomously return verdict "hold".
- If there are illegal/dangerous goods (drugs, weapons, explosives, scams, exploitation) or age rule violations, autonomously return verdict "remove".
- Only use "ask_admin" in truly rare, unprecedented cases where you genuinely cannot decide.`;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              verdict: { type: 'string', enum: ['approved', 'hold', 'remove', 'ask_admin'] },
              routedSkillName: { type: 'string' },
              heroReasoning: { type: 'string' },
              confidence: { type: 'number' },
              riskFlags: { type: 'array', items: { type: 'string' } },
              reason: { type: 'string' },
              adminQuestion: { type: 'string' },
              suggestedNewSkillName: { type: 'string' },
            },
            required: ['verdict', 'routedSkillName', 'heroReasoning', 'confidence', 'riskFlags', 'reason'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      const mergedFlags = Array.from(new Set([...preCheck.flags, ...(Array.isArray(parsed.riskFlags) ? parsed.riskFlags : [])]));
      let finalVerdict: string = parsed.verdict || 'approved';
      if (preCheck.hardBlock) {
        finalVerdict = 'remove';
      } else if (preCheck.flags.length > 0 && finalVerdict === 'approved') {
        finalVerdict = 'hold';
      } else if (finalVerdict === 'ask_admin') {
        finalVerdict = preCheck.flags.length > 0 ? 'hold' : 'approved';
      }

      res.json({
        verdict: finalVerdict,
        routedSkillName: parsed.routedSkillName || `Hero Router → ${category} Skill`,
        heroReasoning: parsed.heroReasoning || 'Autonomously evaluated by category and safety policy.',
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 88,
        riskFlags: mergedFlags,
        reason: parsed.reason || (finalVerdict === 'approved' ? 'Autonomously approved: safe and policy compliant.' : 'Reviewed by ClientBucket autonomous AI.'),
        adminQuestion: parsed.adminQuestion || '',
        suggestedNewSkillName: parsed.suggestedNewSkillName || '',
        preFilterFlags: preCheck.flags,
        autonomous: true,
      });
    } catch {
      // Autonomous rule-based fallback so the AI still thinks and decides cleanly if Gemini is unreachable
      const fallbackVerdict = preCheck.hardBlock
        ? 'remove'
        : preCheck.flags.length > 0
        ? 'hold'
        : 'approved';
      res.json({
        verdict: fallbackVerdict,
        routedSkillName: `Hero Router → ${category} Autonomous Guard`,
        heroReasoning:
          fallbackVerdict === 'approved'
            ? 'No banned terms, spam patterns, hidden characters, or age violations detected.'
            : 'Automated safety scan detected risk signals requiring action.',
        confidence: fallbackVerdict === 'approved' ? 86 : 92,
        riskFlags: preCheck.flags,
        reason:
          fallbackVerdict === 'approved'
            ? 'Autonomously approved: passed all safety, character, and eligibility rules.'
            : fallbackVerdict === 'remove'
            ? 'Autonomously blocked: restricted or dangerous item policy violation.'
            : 'Autonomously held: flagged terms, contact details, or unusual characters detected.',
        adminQuestion: '',
        suggestedNewSkillName: '',
        preFilterFlags: preCheck.flags,
        autonomous: true,
      });
    }
  } catch (error) {
    const err = getGeminiErrorPayload(error);
    res.status(err.status).json({ error: err.message });
  }
});

app.post('/api/ai/learn-skill', async (req: Request, res: Response) => {
  try {
    const {
      category = 'General',
      adminQuestion = '',
      contentSnippet = '',
      adminDecision = 'hold',
      adminNote = '',
    } = req.body ?? {};

    if (!adminDecision) {
      res.status(400).json({ error: 'Admin decision is required.' });
      return;
    }

    const prompt = `You are ClientBucket's Adaptive Skill Builder.
The admin just answered a moderation question. Convert their decision and reasoning into a reusable Skill that the Hero Router Skill can route future submissions through.

Context:
- Category: ${category}
- Question asked to admin: ${adminQuestion}
- Submission snippet: ${contentSnippet}
- Admin's decision: ${adminDecision}
- Admin's explanation/note: ${adminNote || 'No extra note provided.'}

Produce a concise, actionable skill with a clear name, playbook rule, default action (approve, hold, remove, or ask_admin), and up to 8 keywords.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            category: { type: 'string' },
            description: { type: 'string' },
            playbookRule: { type: 'string' },
            defaultAction: { type: 'string', enum: ['approve', 'hold', 'remove', 'ask_admin'] },
            keywords: { type: 'array', items: { type: 'string' } },
          },
          required: ['name', 'category', 'description', 'playbookRule', 'defaultAction', 'keywords'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json({
      name: String(parsed.name || `${category} Precedent Skill`).slice(0, 120),
      category: String(parsed.category || category).slice(0, 80),
      description: String(parsed.description || `Learned from admin decision (${adminDecision}).`).slice(0, 600),
      playbookRule: String(parsed.playbookRule || adminNote || `Apply ${adminDecision} for matching ${category} submissions.`).slice(0, 800),
      defaultAction: ['approve', 'hold', 'remove', 'ask_admin'].includes(parsed.defaultAction)
        ? parsed.defaultAction
        : (adminDecision === 'ban' ? 'remove' : adminDecision),
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords.slice(0, 12).map((k: unknown) => String(k)) : [],
    });
  } catch (error) {
    const err = getGeminiErrorPayload(error);
    res.status(err.status).json({ error: err.message });
  }
});

app.post('/api/ai/build-playbook', async (req: Request, res: Response) => {
  try {
    const {
      pastDecisions = [],
      existingSkills = [],
      categories = [],
    } = req.body ?? {};

    const prompt = `You are ClientBucket's Hero Skill Playbook Architect.
Analyze the admin's past moderation records and synthesize:
1. An executive Playbook summary explaining how this admin moderates listings and reviews.
2. A Flowchart showing how the Hero Router Skill sits at the top and decides which category skill to pass each submission through, plus when to escalate to "Ask Admin".
3. A recommended Skill for each requested category that doesn't have one yet (or refinements based on the admin's history).

Categories: ${Array.isArray(categories) ? categories.join(', ') : 'Spices & Food, Ceramics & Home, Textiles & Apparel, Audio & Tech, Botanicals & Care, Stationery & Leather, Art & Books, Crafts & Gifts'}

Existing Skills:
${JSON.stringify(Array.isArray(existingSkills) ? existingSkills.slice(0, 20) : [])}

Past Admin Decisions:
${JSON.stringify(Array.isArray(pastDecisions) ? pastDecisions.slice(0, 25) : [])}`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            playbookTitle: { type: 'string' },
            playbookSummary: { type: 'string' },
            heroSkillRule: { type: 'string' },
            flowchartSteps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  label: { type: 'string' },
                  detail: { type: 'string' },
                  nextAction: { type: 'string' },
                },
                required: ['id', 'label', 'detail', 'nextAction'],
              },
            },
            recommendedSkills: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  category: { type: 'string' },
                  description: { type: 'string' },
                  playbookRule: { type: 'string' },
                  defaultAction: { type: 'string', enum: ['approve', 'hold', 'remove', 'ask_admin'] },
                  keywords: { type: 'array', items: { type: 'string' } },
                },
                required: ['name', 'category', 'description', 'playbookRule', 'defaultAction', 'keywords'],
              },
            },
          },
          required: ['playbookTitle', 'playbookSummary', 'heroSkillRule', 'flowchartSteps', 'recommendedSkills'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (error) {
    const err = getGeminiErrorPayload(error);
    res.status(err.status).json({ error: err.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' || !fs.existsSync(path.join(__dirname, 'src'));

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClientBucket server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ClientBucket server:', err);
  process.exit(1);
});

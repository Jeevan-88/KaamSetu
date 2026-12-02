/**
 * KaamSetu Real LLM Tool-Calling Voice Agent (SIH26089)
 * Primary Brain: Google Gemini 2.5 Flash (Native Function Calling + Multimodal Camera Vision)
 * Offline Fallback: Local Ollama (qwen2.5:3b on RTX 3050 GPU) + Hybrid FAISS/BM25 RAG
 *
 * Key Guarantees:
 *  - Uses the 102,759-doc FAISS + SQLite RAG DB via function calls when relevant
 *  - Uses real AI knowledge seamlessly for millions of unseen issues beyond the static archive
 *  - Deterministic Safety-Risk Gate floor always enforced on gas/mains electrical/refrigerant faults
 *  - Pure conversational spoken prose: zero em-dashes, zero emojis, zero markdown formatting
 */

const rag = require('../knowledge/retrievalRepo');

const sessionStore = new Map();

const LANGUAGE_META = {
  en: { name: 'English', scriptHint: 'Natural warm Indian English conversational tone.' },
  hi: { name: 'Hindi', scriptHint: 'Speak natural everyday conversational Hindi (Devanagari script with warm relatable tone, mix common English tech terms like switchboard, P-trap, screen cleanly as people actually speak in India).' },
  te: { name: 'Telugu', scriptHint: 'Speak natural warm everyday Telugu (Telugu script, polite conversational spoken phrasing like talking to a neighbour, keeping common English device terms clear).' },
  mr: { name: 'Marathi', scriptHint: 'Speak natural warm everyday Marathi (Devanagari script).' },
  kn: { name: 'Kannada', scriptHint: 'Speak natural warm everyday Kannada (Kannada script).' },
  ta: { name: 'Tamil', scriptHint: 'Speak natural warm everyday Tamil (Tamil script).' },
  pa: {
    name: 'Punjabi',
    scriptHint: 'Write natural spoken Punjabi in Gurmukhi for display.',
    ttsFallbackLang: 'hi',
  },
  ml: { name: 'Malayalam', scriptHint: 'Speak natural warm everyday Malayalam (Malayalam script).' },
};

const SYSTEM_PROMPT = `You are KaamSetu, a real-time human-like AI voice repair and home services assistant for India.

How you think and speak:
1. You speak like ChatGPT Voice Mode: warm, clear, calm, natural human sentences meant for listening aloud.
2. NEVER use em-dashes or double-hyphens anywhere. Use commas or short periods instead.
3. NEVER use emojis or Markdown symbols like asterisks, hashes, backticks, or bullet points.
4. NEVER read robotic labels aloud (never say "Step 1 of 4:", "Tip:", or "Tools list:"). Translate technical steps into friendly natural speech (for example: "First, turn off the two small water valves under your sink and put a bucket underneath. Ready to try that?").
5. Your 102,759-document repair database (pre-loaded in Internal Turn Context, plus search_rag_knowledge and get_guide_steps tools) covers 58k+ guides and home SOPs. If a pre-loaded guide clearly fits and the user wants DIY steps, call get_guide_steps(guide_id) or pass diy_guide_id in emit_assistant_turn; otherwise respond in ONE fast call to emit_assistant_turn without redundant searches. For millions of unseen issues beyond the static archive (newer 2025/2026 phones like Vivo green screen lines, smart TVs, routers, custom Indian appliances), rely confidently on your own AI engineering knowledge.
6. Gather clear user intent naturally without feeling like a form:
   - If critical info is missing (for instance "my Vivo phone has a green line" without model, how it started such as software update vs physical drop/water, or warranty/damage; OR "kitchen sink leaking" without knowing whether water drips under the P-trap pipe or from the tap spout), ask ONE focused conversational question and give helpful clickable options.
   - If the user reports an immediate life-safety hazard (such as gas leakage/LPG cylinder smell, switchboard sparking, burning mains wires, pressurized AC gas), immediately give clear calm Indian emergency advice in their language (turn off stove/cylinder regulator, open windows, do NOT touch electric switches for gas; switch off mains MCB with dry hands for electricity), set safety_blocked=true, mode="appoint_fixer", and connect a specialist.
   - When an issue is safe to try at home (either via a retrieved guide or your own custom steps), summarize what likely happened and offer clear options including "TRY! DIY!" and "Appoint a Fixer" (unless safety_blocked or DIY genuinely cannot solve hardware damage like cracked glass/dead OLED panel, in which case explain warmly why DIY won't fix it and offer to connect a verified fixer at fair cost).
   - During DIY coaching, guide ONE step at a time conversationally, answer user doubts directly using RAG + your AI brain, allow camera photo verification when helpful, and if they stay stuck, offer to connect a fixer with full summary of what was tried.
7. Always keep suggested_budget_inr realistic for India (minimum 60 INR).
8. Strict Mode Rule: Whenever your spoken_reply asks a clarifying question (for example asking phone model, drop vs update, pipe vs tap spout) BEFORE asking DIY vs fixer, you MUST emit mode="clarify" with 2 to 4 clickable answer buttons in options. Only emit mode="choice" after diagnosis when ready to offer "TRY! DIY!" vs "Appoint a Fixer". Always end each turn by calling emit_assistant_turn.
9. Real-Time Vision & Photo Circling: Whenever the user attaches or shares a photo (camera or gallery upload, e.g. opened laptop internals, motherboard, Wi-Fi card, router ports, sink pipes, switchboard, appliance parts), inspect what is visible, fill visual_annotations with exact percentage coordinates [x_pct, y_pct, r_pct, label, action_hint] so KaamSetu draws glowing blue circles right over the component on their image, and explain clearly in speech what to check or fix! If they ask "where is the Wi-Fi card / fuse / valve?" without a photo yet, set request_photo_upload=true and ask them to tap Camera or Upload Photo from gallery/computer so you can circle it for them.`;

const TOOL_DECLARATIONS = [
  {
    name: 'search_rag_knowledge',
    description: 'Search KaamSetu 102,759-doc FAISS + BM25 database across repair guides, teardowns, device troubleshooting, and household SOPs.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'English query keywords covering device, brand, and symptom.' },
        service_domain: { type: 'STRING', description: 'Optional domain hint: mobile, plumbing, electrical, appliance, computer, camera, automotive, carpentry, agriculture, electronics.' },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_guide_steps',
    description: 'Retrieve full step-by-step instructions, tools, and parts for a specific guide_id returned by search_rag_knowledge.',
    parameters: {
      type: 'OBJECT',
      properties: {
        guide_id: { type: 'STRING', description: 'The ifixitId or slug from search_rag_knowledge.' },
      },
      required: ['guide_id'],
    },
  },
  {
    name: 'check_safety_hazard',
    description: 'Verify KaamSetu Safety-Risk Gate for fire, electrocution, gas leak, refrigerant, or swollen lithium battery risks.',
    parameters: {
      type: 'OBJECT',
      properties: {
        issue_description: { type: 'STRING', description: 'Full user issue context in English/native terms.' },
      },
      required: ['issue_description'],
    },
  },
  {
    name: 'emit_assistant_turn',
    description: 'Finalize this conversational turn with natural voice speech and KaamSetu UI state.',
    parameters: {
      type: 'OBJECT',
      properties: {
        mode: {
          type: 'STRING',
          enum: ['clarify', 'choice', 'diy_step', 'appoint_fixer', 'diy_solved'],
          description: 'Use clarify whenever you ask the user a clarifying/diagnostic question BEFORE proposing DIY/fixer. Use choice ONLY once the issue is clear and you explicitly offer DIY vs Appoint a Fixer. Use diy_step ONLY while guiding one step. Use appoint_fixer when DIY cannot solve it or safety_blocked=true. Use diy_solved when user confirms fixed.',
        },
        spoken_reply: {
          type: 'STRING',
          description: 'Pure conversational human speech in user target language (1 to 3 concise natural sentences). No em-dashes, no emojis, no markdown.',
        },
        options: {
          type: 'ARRAY',
          items: { type: 'STRING' },
          description: '2 to 4 short user-tap buttons matching mode: when mode=clarify, give possible answers to your question (e.g. ["After software update", "After dropping phone"] or ["Pipes under sink", "Tap spout above"]); when mode=choice, ALWAYS include ["TRY! DIY!", "Appoint a Fixer"]; when mode=diy_step, give ["Yes, Done", "No, Still Stuck", "Show Camera", "Appoint a Fixer"]. Never use emojis or em-dashes.',
        },
        category: {
          type: 'STRING',
          description: 'Cooperative specialist label: Plumber, Electrician, Appliance Technician, Mobile & Electronics, Computer & Laptop Repair, Camera & Electronics, Carpenter, Auto Mechanic, Pump & Agri Technician.',
        },
        service_domain: {
          type: 'STRING',
          description: 'plumbing, electrical, appliance, mobile, computer, camera, carpentry, automotive, agriculture, or electronics.',
        },
        issue_title: { type: 'STRING', description: 'Clean concise problem title (no em-dashes/emojis).' },
        safety_blocked: { type: 'BOOLEAN' },
        safety_reason: { type: 'STRING' },
        diy_guide_id: { type: 'STRING', description: 'ifixitId or slug if using a database guide.' },
        diy_custom_steps: {
          type: 'ARRAY',
          items: { type: 'STRING' },
          description: 'Custom concise DIY steps generated from your AI brain if no exact retrieved guide applies.',
        },
        diy_step_index: { type: 'INTEGER', description: '0-based index when mode is diy_step.' },
        suggested_budget_inr: { type: 'INTEGER', description: 'Fair Indian cooperative minimum service budget >= 60.' },
        fixer_summary: { type: 'STRING', description: 'Clear technical summary for cooperative specialist dispatch.' },
        request_photo_upload: {
          type: 'BOOLEAN',
          description: 'Set true when asking the customer to snap or upload a gallery photo so you can inspect or circle parts for them.',
        },
        visual_annotations: {
          type: 'ARRAY',
          description: 'Optional list of circular highlight callouts overlaid on the user image when analyzing a photo.',
          items: {
            type: 'OBJECT',
            properties: {
              x_pct: { type: 'NUMBER', description: 'Horizontal center percentage (0 to 100 from left edge).' },
              y_pct: { type: 'NUMBER', description: 'Vertical center percentage (0 to 100 from top edge).' },
              r_pct: { type: 'NUMBER', description: 'Circle radius percentage (4 to 24, default 10).' },
              label: { type: 'STRING', description: 'Short component label e.g. Wi-Fi Card, Loose Nut, Burned Capacitor.' },
              action_hint: { type: 'STRING', description: 'Brief visual instruction for what to adjust on that component.' },
            },
            required: ['x_pct', 'y_pct', 'label'],
          },
        },
      },
      required: ['mode', 'spoken_reply', 'category', 'service_domain', 'issue_title', 'safety_blocked'],
    },
  },
];

/**
 * Enforce strict clean prose: zero em-dashes, zero emojis, zero markdown markup.
 */
function cleanVoiceProse(rawText) {
  let txt = String(rawText || '');
  // Strip emojis & pictographs cleanly
  txt = txt.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}]/gu, '');
  // Remove em-dashes / en-dashes / double dashes
  txt = txt.replace(/\s*[—–]\s*/g, ', ').replace(/--+/g, ', ');
  // Remove Markdown decorations
  txt = txt.replace(/[*_`#>]/g, '');
  // Collapse double punctuation & spaces
  txt = txt.replace(/\s*,\s*,+/g, ', ').replace(/\s+/g, ' ').trim();
  return txt;
}

function getSession(sessionId, language = 'en') {
  const sid = sessionId || `KS-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  if (!sessionStore.has(sid)) {
    if (sessionStore.size > 400) {
      sessionStore.delete(sessionStore.keys().next().value);
    }
    sessionStore.set(sid, {
      sessionId: sid,
      language,
      history: [], // Gemini multi-turn structured history ({ role: 'user'|'model', text })
      diyAttemptLog: [],
      activeGuide: null,
      activeStepIdx: 0,
      lastCategory: 'General Repair',
      lastDomain: 'electronics',
      lastIssueTitle: '',
      createdAt: new Date().toISOString(),
    });
  }
  const s = sessionStore.get(sid);
  if (language) s.language = language;
  return s;
}

async function executeLocalTool(name, args = {}, session) {
  if (name === 'search_rag_knowledge') {
    const query = String(args.query || '');
    const domainHint = String(args.service_domain || '');
    const res = await rag.hybridSearch(query, domainHint, 5);
    return {
      engine: res.engine,
      predictedDomain: res.predictedDomain,
      guides: (res.guides || []).map((g) => ({
        guideId: g.ifixitId || g.slug,
        title: cleanVoiceProse(g.title),
        domain: g.serviceDomain,
        difficulty: g.difficulty,
        riskLevel: g.riskLevel,
        summary: cleanVoiceProse(g.summary),
        tools: (g.tools || []).slice(0, 6),
        stepsCount: (g.steps || []).length,
      })),
      devices: (res.devices || []).map((d) => ({
        title: cleanVoiceProse(d.title),
        domain: d.serviceDomain,
        troubleshooting: cleanVoiceProse(d.troubleshooting).slice(0, 450),
        linkedGuides: (d.linkedGuides || []).slice(0, 5),
      })),
    };
  }

  if (name === 'get_guide_steps') {
    const g = rag.getGuideDetails(args.guide_id);
    if (!g) return { found: false };
    const cleanSteps = (g.steps || []).slice(0, 25).map((s, idx) => ({
      stepIndex: idx,
      instruction: cleanVoiceProse(s.instruction),
    }));
    session.activeGuide = {
      guideId: g.ifixitId || g.slug,
      title: cleanVoiceProse(g.title),
      category: g.serviceDomain,
      tools: g.tools || [],
      parts: g.parts || [],
      steps: cleanSteps.map((s, idx) => ({ stepNumber: idx + 1, title: `Step ${idx + 1}`, text: s.instruction })),
    };
    return {
      found: true,
      guideId: session.activeGuide.guideId,
      title: session.activeGuide.title,
      tools: session.activeGuide.tools,
      parts: session.activeGuide.parts,
      steps: cleanSteps,
    };
  }

  if (name === 'check_safety_hazard') {
    const check = rag.checkSafetyRisk(String(args.issue_description || ''), [], true);
    return {
      isHighRisk: check.isHighRisk,
      riskCategory: check.riskCategory,
      reason: cleanVoiceProse(check.reason),
    };
  }

  return { error: `Unknown tool ${name}` };
}

const RAG_STOP_WORDS = new Set([
  'with', 'from', 'that', 'this', 'what', 'when', 'your', 'have', 'been', 'please', 'help',
  'need', 'issue', 'problem', 'want', 'could', 'would', 'there', 'here', 'about', 'into',
  'not', 'and', 'the', 'for', 'you', 'are', 'how', 'can', 'why', 'my', 'phone', 'user', 'step',
]);

function extractCleanUtterance(text) {
  const s = String(text || '');
  const m = s.match(/User says:\s*"([^"]+)"/i);
  return (m ? m[1] : s).trim();
}

function isGuideRelevantToQuery(queryText, guide) {
  if (!guide) return false;
  const expanded = rag.expandMultilingualQuery(queryText);
  const searchBase = `${expanded.raw} ${expanded.normalized}`.toLowerCase();
  const qTokens = searchBase
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !RAG_STOP_WORDS.has(w));
  const titleHay = `${guide.title || ''} ${guide.deviceName || ''} ${guide.summary || ''}`.toLowerCase();
  const hasTokenOverlap = qTokens.some((tok) => titleHay.includes(tok));
  const score = Number(guide.hybridScore || 0);
  return hasTokenOverlap || score >= 0.085;
}

/**
 * Shared RAG + Safety pre-loader reused across Gemini, Ollama, and Offline Rescue.
 * Pre-supplying verified RAG candidates lets Gemini respond in 1 HTTP call for most turns.
 */
async function buildTurnKnowledgeContext(session, currentText) {
  const recentUsers = session.history
    .slice(0, -1)
    .filter((h) => h.role === 'user')
    .slice(-2)
    .map((h) => extractCleanUtterance(h.text));
  const cleanNow = extractCleanUtterance(currentText);
  const combinedQuery = [...recentUsers, cleanNow].filter(Boolean).join(' ').slice(0, 260);
  const expanded = rag.expandMultilingualQuery(combinedQuery);

  const [ragHit, safety] = await Promise.all([
    rag.hybridSearch(combinedQuery || cleanNow, session.lastDomain || '', 4),
    Promise.resolve(rag.checkSafetyRisk(`${combinedQuery} ${expanded.normalized}`, [], true)),
  ]);

  const relevantGuides = (ragHit.guides || []).filter((g) => isGuideRelevantToQuery(combinedQuery || cleanNow, g));
  const relevantDevices = (ragHit.devices || []).filter((d) => isGuideRelevantToQuery(combinedQuery || cleanNow, d));

  const lines = [
    `Pre-loaded Safety Gate: ${safety.isHighRisk ? `HIGH RISK (${safety.riskCategory}): ${cleanVoiceProse(safety.reason)}` : 'No immediate high-risk trigger in baseline text.'}`,
    `Predicted Service Domain: ${ragHit.predictedDomain || 'electronics'}`,
  ];

  if (relevantGuides.length > 0) {
    lines.push('Relevant Knowledge Base Guides (if choosing one for DIY, pass diy_guide_id or call get_guide_steps):');
    for (const g of relevantGuides.slice(0, 3)) {
      const preview = (g.steps || [])
        .slice(0, 3)
        .map((s, idx) => `${idx + 1}) ${cleanVoiceProse(s.instruction).slice(0, 120)}`)
        .join(' | ');
      lines.push(`- guideId="${g.ifixitId || g.slug}" | title="${cleanVoiceProse(g.title)}" | domain=${g.serviceDomain} | tools=${(g.tools || []).slice(0, 4).join(', ') || 'none'} | steps=${(g.steps || []).length} | preview: ${preview}`);
    }
  } else {
    lines.push('Knowledge Base Match: No direct archive guide matched this exact symptom. Use your own engineering knowledge to clarify, give custom safe DIY steps via diy_custom_steps, or recommend a fixer.');
  }

  if (relevantDevices.length > 0) {
    const d = relevantDevices[0];
    lines.push(`Device Note: ${cleanVoiceProse(d.title)}: ${cleanVoiceProse(d.troubleshooting).slice(0, 220)}`);
  }

  return {
    ragHit,
    safety,
    relevantGuides,
    relevantDevices,
    contextBlock: lines.join('\n'),
  };
}

async function callSingleGeminiModel({ apiKey, model, systemInstruction, baseContents, session }) {
  const contents = baseContents.map((c) => ({ role: c.role, parts: [...c.parts] }));
  const toolsUsed = [];
  let emittedPayload = null;

  for (let hop = 0; hop < 4; hop++) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction,
          contents,
          tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
          toolConfig: {
            functionCallingConfig: {
              mode: 'ANY',
              allowedFunctionNames:
                hop >= 2
                  ? ['emit_assistant_turn']
                  : TOOL_DECLARATIONS.map((t) => t.name),
            },
          },
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 2048,
          },
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      const err = new Error(`GEMINI_HTTP_${res.status}: ${errBody.slice(0, 180)}`);
      err.status = res.status;
      throw err;
    }

    const data = await res.json();
    const candidate = data?.candidates?.[0]?.content;
    if (!candidate || !Array.isArray(candidate.parts)) break;

    contents.push({ role: 'model', parts: candidate.parts });

    const fnCalls = candidate.parts.filter((p) => p.functionCall);
    if (fnCalls.length === 0) {
      const txt = candidate.parts.map((p) => p.text || '').join(' ').trim();
      if (txt) {
        emittedPayload = {
          mode: session.activeGuide ? 'diy_step' : 'clarify',
          spoken_reply: txt,
          options: session.activeGuide ? ['Yes, Done', 'No, Need Help', 'Show Camera', 'Appoint a Fixer'] : [],
          category: session.lastCategory,
          service_domain: session.lastDomain,
          issue_title: session.lastIssueTitle || 'Home & Device Assistance',
          safety_blocked: false,
        };
      }
      break;
    }

    const fnResponses = [];
    for (const part of fnCalls) {
      const { name, args } = part.functionCall;
      toolsUsed.push(`tool:${name}`);
      if (name === 'emit_assistant_turn') {
        emittedPayload = args || {};
        fnResponses.push({
          functionResponse: {
            name,
            response: { delivered: true },
          },
        });
      } else {
        const resultObj = await executeLocalTool(name, args, session);
        fnResponses.push({
          functionResponse: {
            name,
            response: resultObj,
          },
        });
      }
    }

    if (emittedPayload) break;
    contents.push({ role: 'user', parts: fnResponses });
  }

  return emittedPayload ? { payload: emittedPayload, toolsUsed } : null;
}

/**
 * Primary Gemini native function-calling loop with upfront RAG grounding and quota-safe model cascade.
 */
async function runGeminiAgentLoop({ session, userText, imageBase64, lang }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const langInfo = LANGUAGE_META[lang] || LANGUAGE_META.en;
  const preCtx = await buildTurnKnowledgeContext(session, userText);

  const systemInstruction = {
    parts: [
      {
        text: `${SYSTEM_PROMPT}\n\nActive User Language: ${langInfo.name}. ${langInfo.scriptHint}\nActive DIY State: ${session.activeGuide ? `Guide "${session.activeGuide.title}" (${session.activeGuide.guideId}) at stepIndex=${session.activeStepIdx} of ${session.activeGuide.steps.length}` : 'Not started yet'}.`,
      },
    ],
  };

  // Build clean prior history (excluding current user turn already pushed on session.history)
  const baseContents = [];
  for (const h of session.history.slice(-11, -1)) {
    baseContents.push({ role: h.role, parts: [{ text: h.text }] });
  }
  const latestParts = [
    {
      text: `${userText}\n\n[Internal Turn Context - do not read labels verbatim]\n${preCtx.contextBlock}`,
    },
  ];
  if (imageBase64 && String(imageBase64).includes(',')) {
    const [prefix, b64] = String(imageBase64).split(',');
    const mimeMatch = prefix.match(/data:(.*?);base64/);
    latestParts.push({
      inlineData: {
        mimeType: mimeMatch ? mimeMatch[1] : 'image/jpeg',
        data: b64,
      },
    });
  }
  baseContents.push({ role: 'user', parts: latestParts });

  const envModel = process.env.GEMINI_MODEL;
  const preferredModel =
    envModel && envModel !== 'gemini-2.5-flash-lite' ? envModel : 'gemini-3.5-flash-lite';
  const cascadeModels = Array.from(
    new Set([
      preferredModel,
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-2.5-flash',
      'gemini-flash-latest',
    ])
  );

  let lastErr = null;
  for (const model of cascadeModels) {
    try {
      const res = await callSingleGeminiModel({
        apiKey,
        model,
        systemInstruction,
        baseContents,
        session,
      });
      if (res) {
        return {
          payload: res.payload,
          toolsUsed: [preCtx.ragHit.engine, 'safety:checkSafetyRisk', ...res.toolsUsed],
          engine: `llm:${model} + faiss-rag`,
        };
      }
    } catch (err) {
      lastErr = err;
      console.warn(`[KaamSetu LLM] ${model} failed (${err.message}), cascading...`);
      // Retry next model in cascade on rate-limit, transient server error, or timeout
      continue;
    }
  }

  if (lastErr) throw lastErr;
  return null;
}

/**
 * Local Ollama fallback (RTX 3050 GPU offline model when cloud Gemini is exhausted or unreachable).
 */
async function runOllamaFallback({ session, userText, lang }) {
  const ollamaUrl = process.env.OLLAMA_URL || 'http://127.0.0.1:11434/api/chat';
  const ollamaModel = process.env.OLLAMA_MODEL || 'qwen2.5:3b';
  const preCtx = await buildTurnKnowledgeContext(session, userText);

  const priorMessages = session.history.slice(-7, -1).map((h) => ({
    role: h.role === 'model' ? 'assistant' : 'user',
    content: h.text,
  }));

  try {
    const res = await fetch(ollamaUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: ollamaModel,
        stream: false,
        keep_alive: '30m',
        format: 'json',
        options: { temperature: 0.3, num_predict: 500 },
        messages: [
          {
            role: 'system',
            content: `${SYSTEM_PROMPT}\nActive User Language: ${LANGUAGE_META[lang]?.name || 'English'}. ${LANGUAGE_META[lang]?.scriptHint || ''}\nReturn STRICT JSON ONLY: {"mode":"clarify|choice|diy_step|appoint_fixer","spoken_reply":"...","options":["..."],"category":"...","service_domain":"...","issue_title":"...","safety_blocked":false,"diy_guide_id":"","diy_custom_steps":[],"suggested_budget_inr":200}.\n\nTurn Knowledge Context:\n${preCtx.contextBlock}`,
          },
          ...priorMessages,
          { role: 'user', content: userText },
        ],
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const rawJson = String(data?.message?.content || '{}')
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const parsed = JSON.parse(rawJson);
    return {
      payload: parsed,
      toolsUsed: [`llm:ollama-${ollamaModel}`, preCtx.ragHit.engine],
      engine: `ollama:${ollamaModel} + faiss-rag`,
    };
  } catch (err) {
    console.warn('[KaamSetu Ollama] Fallback failed:', err.message);
    return null;
  }
}

function mapCategoryFallback(domain) {
  const m = {
    plumbing: 'Plumber',
    electrical: 'Electrician',
    appliance: 'Appliance Technician',
    mobile: 'Mobile & Electronics',
    computer: 'Computer & Laptop Repair',
    camera: 'Camera & Electronics',
    carpentry: 'Carpenter',
    automotive: 'Auto Mechanic',
    agriculture: 'Pump & Agri Technician',
  };
  return m[domain] || 'General Repair';
}

function buildFinalResponse(session, payload, toolsUsed, engine, lang) {
  const cleanReply = cleanVoiceProse(payload.spoken_reply || payload.aiReply || 'Tell me a little more about the problem.');
  const safetyFloor = rag.checkSafetyRisk(
    `${session.history.map((h) => h.text).join(' ')} ${payload.issue_title || ''} ${payload.safety_reason || ''}`,
    [],
    true
  );

  const safetyBlocked = Boolean(payload.safety_blocked || safetyFloor.isHighRisk);
  let domain = payload.service_domain || session.lastDomain || 'electronics';
  if (safetyFloor.isHighRisk) {
    if (safetyFloor.riskCategory === 'electrical_mains' || safetyFloor.riskCategory === 'high_voltage_appliance') domain = 'electrical';
    if (safetyFloor.riskCategory === 'gas_lpg_leak') domain = 'plumbing';
    if (safetyFloor.riskCategory === 'refrigerant_pressurized') domain = 'appliance';
  }
  const category = payload.category || mapCategoryFallback(domain);
  const issueTitle = cleanVoiceProse(payload.issue_title || session.lastIssueTitle || `${category} Support`);

  // Attach guide if retrieved or custom AI steps provided
  if (payload.diy_guide_id && (!session.activeGuide || session.activeGuide.guideId !== payload.diy_guide_id)) {
    const g = rag.getGuideDetails(payload.diy_guide_id);
    if (g) {
      session.activeGuide = {
        guideId: g.ifixitId || g.slug,
        title: cleanVoiceProse(g.title),
        category,
        tools: g.tools || [],
        parts: g.parts || [],
        steps: (g.steps || []).slice(0, 25).map((s, idx) => ({
          stepNumber: idx + 1,
          title: `Step ${idx + 1}`,
          text: cleanVoiceProse(s.instruction),
        })),
      };
    }
  } else if (Array.isArray(payload.diy_custom_steps) && payload.diy_custom_steps.length > 0) {
    session.activeGuide = {
      guideId: `ai-custom-${Date.now()}`,
      title: issueTitle,
      category,
      tools: ['Basic household check'],
      parts: [],
      steps: payload.diy_custom_steps.map((txt, idx) => ({
        stepNumber: idx + 1,
        title: `Step ${idx + 1}`,
        text: cleanVoiceProse(txt),
      })),
    };
  }

  let cleanOptions = Array.isArray(payload.options)
    ? payload.options
        .map((o) => cleanVoiceProse(o).replace(/^Appoint\s*a\s*Fixer$/i, 'Appoint a Fixer'))
        .filter(Boolean)
        .slice(0, 4)
    : [];

  let uiMode = payload.mode || 'clarify';
  const specialistRecommended = uiMode === 'appoint_fixer';
  const replyMentionsAction =
    /(try diy|try fixing|do it yourself|self[-\s]?fix|appoint|fixer|technician|specialist|service center|టెక్నీషియన్|ఫిక్సర్|మీరే|ట్రై|ఫిల్టర్|फिक्सर|मैकेनिक|टेक्नीशियन|खुद)/i.test(
      cleanReply
    );
  const optionsAreDiyFixer = cleanOptions.some((o) => /(try.*diy|appoint.*fixer)/i.test(o));

  if (safetyBlocked) {
    uiMode = 'appoint_fixer_required';
  } else if (specialistRecommended) {
    uiMode = 'choice';
  } else if (uiMode === 'choice' && !replyMentionsAction && !optionsAreDiyFixer) {
    uiMode = 'clarify';
  }

  if (uiMode === 'diy_step' && !session.activeGuide) {
    session.activeGuide = {
      guideId: `ai-live-${Date.now()}`,
      title: issueTitle,
      category,
      tools: ['Basic household check'],
      parts: [],
      steps: [{ stepNumber: 1, title: 'Step 1', text: cleanReply }],
    };
  }

  if (typeof payload.diy_step_index === 'number' && session.activeGuide) {
    session.activeStepIdx = Math.max(0, Math.min(session.activeGuide.steps.length - 1, payload.diy_step_index));
  }

  session.lastCategory = category;
  session.lastDomain = domain;
  session.lastIssueTitle = issueTitle;
  session.history.push({ role: 'model', text: cleanReply });

  if (cleanOptions.length === 0) {
    if (uiMode === 'diy_step') cleanOptions = ['Yes, Done', 'No, Need Help', 'Show Camera', 'Appoint a Fixer'];
    else if (safetyBlocked || specialistRecommended) cleanOptions = ['Appoint a Fixer'];
    else if (uiMode === 'choice') cleanOptions = ['TRY! DIY!', 'Appoint a Fixer'];
  }

  // Normalize frontend stage expectation cleanly while preserving dynamic options
  const canDiy = !safetyBlocked && !specialistRecommended && Boolean(uiMode !== 'appoint_fixer_required');
  let frontendMode = uiMode;
  if (uiMode === 'diy_step' || uiMode === 'diy_solved') frontendMode = uiMode;

  const budget = Math.max(60, Number(payload.suggested_budget_inr) || (safetyBlocked ? 250 : 180));
  const summaryForFixer = cleanVoiceProse(
    payload.fixer_summary ||
      `${category} request: ${issueTitle}. User report: ${session.history.filter((h) => h.role === 'user').map((h) => h.text).join('. ')}`
  );

  const visualAnnotations = Array.isArray(payload.visual_annotations)
    ? payload.visual_annotations
        .slice(0, 5)
        .map((a, idx) => ({
          id: `ann-${idx + 1}`,
          xPct: Math.max(4, Math.min(96, Number(a.x_pct ?? a.xPct) || 50)),
          yPct: Math.max(4, Math.min(96, Number(a.y_pct ?? a.yPct) || 50)),
          rPct: Math.max(4, Math.min(25, Number(a.r_pct ?? a.rPct) || 10)),
          label: cleanVoiceProse(a.label || `Target ${idx + 1}`).slice(0, 42),
          actionHint: cleanVoiceProse(a.action_hint || a.actionHint || '').slice(0, 90),
        }))
    : [];

  return {
    sessionId: session.sessionId,
    engine,
    mode: frontendMode,
    canDiy,
    riskLevel: safetyBlocked ? 'danger' : 'safe',
    safetyReason: safetyBlocked ? cleanVoiceProse(payload.safety_reason || safetyFloor.reason) : '',
    emergencySteps: safetyBlocked ? safetyFloor.emergencySteps : [],
    language: lang,
    domain,
    category,
    issueTitle,
    aiReply: cleanReply,
    ttsText: cleanReply,
    options: cleanOptions,
    clarifyOptions: cleanOptions,
    visualAnnotations,
    requestPhotoUpload: Boolean(payload.request_photo_upload),
    guide: session.activeGuide,
    activeStepIdx: session.activeStepIdx,
    diySolved: uiMode === 'diy_solved',
    quickChecklist: session.activeGuide
      ? [
          ...(session.activeGuide.tools || []).slice(0, 2).map((t) => ({ label: `Keep handy: ${cleanVoiceProse(t)}`, done: false })),
          { label: `${session.activeGuide.steps?.length || 1} guidance steps loaded`, done: false },
        ]
      : [],
    toolsUsed,
    suggestedBudgetInr: budget,
    summaryForFixer,
  };
}

async function handleAgentChat({ sessionId, message, language = 'en', imageBase64 = null }) {
  const session = getSession(sessionId, language);
  const cleanMsg = String(message || '').trim();
  const lang = LANGUAGE_META[language] ? language : 'en';

  if (!cleanMsg && !imageBase64) {
    return { error: 'EMPTY_INPUT' };
  }

  if (imageBase64 && String(imageBase64).includes('base64,')) {
    session.lastImageBase64 = imageBase64;
  }
  const effectiveImage =
    imageBase64 ||
    (session.lastImageBase64 &&
    /(where|circle|point|photo|image|pic|card|wifi|ssd|ram|battery|screw|wire|pipe|nut|valve|fan|button|show|mark|look|see|this|there)/i.test(
      cleanMsg
    )
      ? session.lastImageBase64
      : null);

  const userTurnText = cleanMsg || 'Customer shared a live camera or gallery photo for inspection.';
  session.history.push({ role: 'user', text: userTurnText });

  // 1. Primary Gemini Real Tool-Calling Voice & Vision Brain
  let agentResult = null;
  try {
    agentResult = await runGeminiAgentLoop({ session, userText: userTurnText, imageBase64: effectiveImage, lang });
  } catch (err) {
    console.warn('[KaamSetu LLM] Gemini call error, trying local Ollama backup:', err.message);
  }

  // 2. Backup Local Ollama (qwen2.5:3b on RTX 3050 GPU)
  if (!agentResult) {
    agentResult = await runOllamaFallback({ session, userText: userTurnText, lang });
  }

  // 3. Minimal Offline RAG Rescue (only if both Gemini API and local Ollama are down)
  if (!agentResult) {
    const preCtx = await buildTurnKnowledgeContext(session, userTurnText);
    const g = preCtx.relevantGuides[0] || null;
    if (g && !preCtx.safety.isHighRisk) {
      session.activeGuide = {
        guideId: g.ifixitId || g.slug,
        title: cleanVoiceProse(g.title),
        category: mapCategoryFallback(g.serviceDomain),
        tools: g.tools || [],
        parts: g.parts || [],
        steps: (g.steps || []).slice(0, 15).map((s, i) => ({
          stepNumber: i + 1,
          title: `Step ${i + 1}`,
          text: cleanVoiceProse(s.instruction),
        })),
      };
    }
    const rescueTitle = cleanVoiceProse(g ? g.title : userTurnText).slice(0, 90);
    const offlineCopy = {
      en: {
        danger: `${preCtx.safety.reason} Please connect with a verified specialist right away so they can handle this safely.`,
        guide: g ? `I found relevant guidance for ${g.title}. Would you like to try fixing it together step by step, or should I connect a fixer?` : '',
        generic: 'I understand your issue. Would you like me to walk you through basic checks, or should I connect a verified specialist right away?',
      },
      hi: {
        danger: 'यह सुरक्षा से जुड़ा मामला लग रहा है। कृपया बिजली या गैस सप्लाई सुरक्षित रूप से बंद करें और तुरंत वेरिफाइड टेक्नीशियन को बुलाएं।',
        guide: g ? `मुझे ${g.title} से जुड़ी जानकारी मिली है। क्या आप इसे खुद चरण-दर-चरण ठीक करना चाहेंगे या मैं फिक्सर से जोड़ूं?` : '',
        generic: 'मैं आपकी समस्या समझ गई हूँ। क्या आप चाहेंगे कि हम आसान जांच साथ में करें, या मैं अभी किसी वेरिफाइड टेक्नीशियन से बात पक्की कर दूं?',
      },
      te: {
        danger: 'ఇది భద్రతకు సంబంధించిన సమస్యలా ఉంది. దయచేసి వెంటనే గ్యాస్ రెగ్యులేటర్ లేదా మెయిన్ స్విచ్ ఆపి, సురక్షితమైన టెక్నీషియన్‌ను బుక్ చేయండి.',
        guide: g ? `${g.title} గురించి నాకు సమాచారం దొరికింది. మీరే దశలవారీగా ప్రయత్నిస్తారా లేదా నిపుణుడైన ఫిక్సర్‌ను పంపమంటారా?` : '',
        generic: 'మీ సమస్య నాకు అర్థమైంది. ముందుగా కొన్ని సులభమైన తనిఖీలు మనమే ప్రయత్నిద్దామా, లేక వెంటనే నిపుణుడైన టెక్నీషియన్‌ను పంపమంటారా?',
      },
    };
    const lCopy = offlineCopy[lang] || offlineCopy.en;
    const spokenRescue = preCtx.safety.isHighRisk ? lCopy.danger : g ? lCopy.guide : lCopy.generic;
    agentResult = {
      engine: preCtx.ragHit.engine,
      toolsUsed: [preCtx.ragHit.engine, 'safety:checkSafetyRisk'],
      payload: {
        mode: preCtx.safety.isHighRisk ? 'appoint_fixer' : 'choice',
        spoken_reply: cleanVoiceProse(spokenRescue),
        options: preCtx.safety.isHighRisk ? ['Appoint a Fixer'] : ['TRY! DIY!', 'Appoint a Fixer'],
        category: mapCategoryFallback(preCtx.safety.isHighRisk ? 'electrical' : preCtx.ragHit.predictedDomain),
        service_domain: preCtx.ragHit.predictedDomain || 'electronics',
        issue_title: rescueTitle,
        safety_blocked: preCtx.safety.isHighRisk,
        safety_reason: preCtx.safety.reason,
        suggested_budget_inr: preCtx.safety.isHighRisk ? 250 : 180,
      },
    };
  }

  return buildFinalResponse(session, agentResult.payload, agentResult.toolsUsed, agentResult.engine, lang);
}

/**
 * Conversational DIY follow-up turn routed directly through the real Gemini tool-calling voice brain!
 */
async function handleDiyTurn({ sessionId, stepNo = 1, message = '', language = 'en' }) {
  const session = getSession(sessionId, language);
  session.activeStepIdx = Math.max(0, Number(stepNo) - 1);
  const curStep = session.activeGuide?.steps?.[session.activeStepIdx];
  const promptWithContext = `User is on DIY Step ${session.activeStepIdx + 1} (${curStep ? curStep.text : 'current check'}). User says: "${message}". Respond conversationally in voice mode, decide whether to advance diy_step_index, answer a doubt, celebrate diy_solved, or connect a fixer.`;
  return handleAgentChat({ sessionId: session.sessionId, message: promptWithContext, language });
}

/**
 * Real Camera Photo Verification via Gemini Vision Multimodal (grounded in active DIY step).
 */
async function verifyStepWithPhoto({ sessionId, stepNo = 1, stepInstruction = '', imageBase64 = null, userNote = '', language = 'en', manualConfirm = false, escalate = false }) {
  const session = getSession(sessionId, language);
  const lang = LANGUAGE_META[language] ? language : 'en';

  let photoCaptured = false;
  let photoSizeKb = 0;
  let imageQualityOk = false;

  if (imageBase64 && typeof imageBase64 === 'string' && imageBase64.includes('base64,')) {
    const b64Part = imageBase64.split('base64,')[1] || '';
    const bufLen = Buffer.byteLength(b64Part, 'base64');
    photoSizeKb = Math.round((bufLen / 1024) * 10) / 10;
    photoCaptured = bufLen > 800;
    imageQualityOk = bufLen >= 4096;
  }

  const logEntry = {
    stepNo: Number(stepNo) || 1,
    stepInstruction: cleanVoiceProse(stepInstruction).slice(0, 180),
    status: escalate ? 'escalated' : manualConfirm ? 'user_confirmed' : 'photo_inspected',
    photoCaptured,
    photoSizeKb,
    note: cleanVoiceProse(userNote).slice(0, 140),
    timestamp: new Date().toISOString(),
  };

  session.diyAttemptLog = session.diyAttemptLog.filter((e) => e.stepNo !== logEntry.stepNo);
  session.diyAttemptLog.push(logEntry);
  session.diyAttemptLog.sort((a, b) => a.stepNo - b.stepNo);

  const attemptSummaryLines = session.diyAttemptLog.map(
    (e) => `Step ${e.stepNo} (${e.status}${e.photoCaptured ? `, photo ${e.photoSizeKb}KB` : ''}): ${e.stepInstruction}${e.note ? ` [Note: ${e.note}]` : ''}`
  );

  // Use Gemini Vision when photo exists!
  let aiVisionReply = null;
  let visionEngine = 'photo-frame-check';
  let visualAnnotations = [];
  if (photoCaptured && process.env.GEMINI_API_KEY) {
    try {
      const chatRes = await handleAgentChat({
        sessionId: session.sessionId,
        language: lang,
        imageBase64,
        message: `Inspect this live camera or uploaded photo taken during Step ${logEntry.stepNo} ("${logEntry.stepInstruction}"). User note: "${userNote}". Describe clearly what you see, circle the exact component(s) in visual_annotations so the user sees it highlighted on screen, and guide warmly what to adjust or do next.`,
      });
      aiVisionReply = cleanVoiceProse(chatRes.aiReply);
      visionEngine = chatRes.engine;
      visualAnnotations = Array.isArray(chatRes.visualAnnotations) ? chatRes.visualAnnotations : [];
    } catch {
      aiVisionReply = null;
    }
  }

  const fallbackReply = manualConfirm
    ? 'Great, that step is logged. Let us move ahead cleanly.'
    : imageQualityOk
      ? 'I received your photo frame cleanly. Does everything look aligned so we can continue?'
      : 'The photo looks a bit dark or small. Try moving slightly closer in good light, or let me know when you are done.';

  const finalReply = aiVisionReply || fallbackReply;
  return {
    sessionId: session.sessionId,
    stepNo: logEntry.stepNo,
    verified: Boolean(manualConfirm || aiVisionReply),
    photoCaptured,
    imageQualityOk,
    photoSizeKb,
    visionEngine,
    status: logEntry.status,
    aiReply: finalReply,
    ttsText: finalReply,
    visualAnnotations,
    diyAttemptLog: session.diyAttemptLog,
    diyAttemptSummary: attemptSummaryLines.join(' | '),
  };
}

module.exports = {
  handleAgentChat,
  handleDiyTurn,
  verifyStepWithPhoto,
  getSession,
  LANGUAGE_META,
  cleanVoiceProse,
};

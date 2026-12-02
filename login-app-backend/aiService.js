const IFIXIT_API = 'https://www.ifixit.com/api/2.0';

const HIGH_RISK_PATTERNS = [
  { pattern: /\b(gas\s*leak|lpg|cylinder|methane|propane|gas\s*pipe|stove\s*leak)\b/i, reason: 'Active gas leaks carry severe explosion and asphyxiation risk.' },
  { pattern: /\b(switch\s*board|main\s*panel|mcb|breaker|spark|sparks|live\s*wire|electric\s*shock|short\s*circuit|220v|240v|440v|socket\s*burn|burnt\s*wire)\b/i, reason: 'Mains voltage wiring, sparking switchboards, and short circuits pose lethal electrocution and fire hazards.' },
  { pattern: /\b(compressor|refrigerant|freon|gas\s*refill|high\s*pressure\s*boiler|water\s*heater\s*coil)\b/i, reason: 'Pressurized refrigerant and high-wattage heating elements require certified safety equipment.' },
];

const BUILTIN_GUIDES = {
  plumbing: {
    guideId: 'local-plumbing-trap',
    title: 'Kitchen Sink Pipe Leak & Loose Trap Seal Check',
    category: 'Plumbing',
    difficulty: 'Easy',
    duration: '15–25 mins',
    source: 'KaamSetu Cooperative Manual',
    tools: ['Bucket or Towel', 'Adjustable Wrench / Slip-Joint Pliers', 'PTFE Plumber Tape', 'Rubber Washer'],
    modelLayers: [
      { id: 'basin', label: 'Sink Strainer & Flange', note: 'Inspect top putty/seal around drain ring.' },
      { id: 'tailpiece', label: 'Vertical Tailpiece Nut', note: 'Hand-tighten slip nut clockwise; avoid over-torquing PVC.' },
      { id: 'ptrap', label: 'U-Bend / P-Trap Joint', note: 'Place bucket underneath, unscrew slip nuts, clean debris, replace worn rubber washer.' },
      { id: 'wall', label: 'Wall Drain Stub-Out', note: 'Wrap 2–3 turns of PTFE tape clockwise if threaded joint drips.' },
    ],
    steps: [
      {
        title: 'Shut Off Under-Sink Angle Valve & Place Bucket',
        text: 'Close both hot/cold shut-off valves under the sink clockwise and place a bucket directly below the U-bend P-trap.',
        image: '/guides/plumbing.svg',
      },
      {
        title: 'Inspect Slip Nuts & Rubber Washers',
        text: 'Wipe pipes dry with a cloth and run water briefly to pinpoint the exact dripping nut. Unscrew the slip nut, inspect the beveled washer for cracks, and clear trapped hair/grease.',
        image: '/guides/plumbing.svg',
      },
      {
        title: 'Re-Seat Washer, Apply PTFE Tape & Test',
        text: 'Fit a fresh washer with the tapered edge facing the trap, wrap 2–3 clockwise turns of PTFE tape on threaded joints, hand-tighten plus a gentle quarter-turn with pliers, and test for 2 minutes.',
        image: '/guides/plumbing.svg',
      },
    ],
    suggestedBudgetInr: 180,
  },
  carpentry: {
    guideId: 'local-carpentry-hinge',
    title: 'Loose Cabinet / Door Hinge Alignment & Tightening',
    category: 'Carpentry',
    difficulty: 'Easy',
    duration: '10–20 mins',
    source: 'KaamSetu Cooperative Manual',
    tools: ['Phillips Screwdriver', 'Wooden Toothpicks or Matchsticks', 'Wood Glue'],
    modelLayers: [
      { id: 'frame', label: 'Door Frame / Jamb', note: 'Check if screw holes are stripped in soft wood.' },
      { id: 'plate', label: 'Mounting Plate', note: 'Adjust vertical alignment slots before tightening.' },
      { id: 'cup', label: 'Hinge Arm & Tension Screw', note: 'Turn depth/side adjustment screws half a turn to square door gap.' },
    ],
    steps: [
      {
        title: 'Support the Door Leaf',
        text: 'Place a book or wedge under the bottom edge of the sagging door so weight comes off the hinge screws.',
        image: '/guides/carpentry.svg',
      },
      {
        title: 'Reinforce Stripped Screw Holes',
        text: 'If a screw spins freely without biting, coat 2 wooden toothpicks in wood glue, push them into the hole, snap flush, and let set for 10 minutes.',
        image: '/guides/carpentry.svg',
      },
      {
        title: 'Re-Drive Screws & Square the Gap',
        text: 'Drive the hinge screws firmly (do not over-torque), remove the wedge, and fine-tune the side adjustment screw until the door closes evenly.',
        image: '/guides/carpentry.svg',
      },
    ],
    suggestedBudgetInr: 150,
  },
  appliance: {
    guideId: 'local-ac-filter',
    title: 'Split AC Low Airflow — Safe Indoor Filter Cleaning',
    category: 'AC & Appliance Repair',
    difficulty: 'Easy',
    duration: '15 mins',
    source: 'KaamSetu Cooperative Manual',
    tools: ['Dry Microfiber Cloth', 'Mild Soap Water', 'Soft Brush'],
    modelLayers: [
      { id: 'panel', label: 'Front Intake Grille', note: 'Power OFF at stabilizer/MCB before lifting side latches.' },
      { id: 'mesh', label: 'Dual Dust Mesh Filters', note: 'Slide out gently downward; rinse from back side.' },
      { id: 'evap', label: 'Evaporator Fins (Do Not Bend)', note: 'Never spray water directly on PCB/wiring; call fixer if iced up.' },
    ],
    steps: [
      {
        title: 'Switch Off Mains Power Completely',
        text: 'Turn off the AC remote AND flip the wall isolator switch off before touching the indoor unit.',
        image: '/guides/ac.svg',
      },
      {
        title: 'Remove & Wash Mesh Dust Filters',
        text: 'Lift the front panel until it clicks, slide out both mesh filters, rinse under lukewarm water with mild soap, and shade-dry completely.',
        image: '/guides/ac.svg',
      },
      {
        title: 'Reinsert Dry Filters & Check Cooling',
        text: 'Slide dry filters back into tracks, close panel firmly, restore power, and run in Cool mode for 10 minutes. If airflow stays warm or ice forms on coils, book a certified HVAC fixer.',
        image: '/guides/ac.svg',
      },
    ],
    suggestedBudgetInr: 250,
  },
  rural_pump: {
    guideId: 'local-farm-pump',
    title: 'Domestic / Farm Water Pump Air-Lock Priming Guide',
    category: 'Plumbing',
    difficulty: 'Moderate',
    duration: '15–20 mins',
    source: 'KaamSetu Rural & Agri-Care Guide',
    tools: ['Spanner / Wrench', 'Clean Water Funnel (1–2L)', 'Dry Cloth'],
    modelLayers: [
      { id: 'plug', label: 'Top Priming Plug', note: 'Disconnect power before opening brass priming bolt.' },
      { id: 'impeller', label: 'Volute / Impeller Chamber', note: 'Fill completely to purge trapped air pockets.' },
      { id: 'footvalve', label: 'Suction Foot Valve', note: 'If water drains rapidly while pouring, foot valve needs replacement.' },
    ],
    steps: [
      {
        title: 'Isolate Pump Power Supply',
        text: 'Switch off the pump starter and confirm the motor shaft is stationary and dry around the terminal box.',
        image: '/guides/pump.svg',
      },
      {
        title: 'Open Priming Plug & Fill Casing',
        text: 'Unscrew the brass priming plug on top of the pump volute and slowly pour clean water until bubbles stop and water brims at the opening.',
        image: '/guides/pump.svg',
      },
      {
        title: 'Seal Plug & Test Suction Pressure',
        text: 'Tighten the priming plug snugly, start the pump, and check discharge flow within 30 seconds. Shut off immediately if running dry to prevent coil burnout.',
        image: '/guides/pump.svg',
      },
    ],
    suggestedBudgetInr: 220,
  },
};

function stripHtml(text) {
  return String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Fetch repair guide search results and full steps from iFixit's public REST API 2.0.
 */
async function fetchIfixitGuide(query) {
  try {
    const suggestUrl = `${IFIXIT_API}/suggest/${encodeURIComponent(query)}?doctypes=guide`;
    const sRes = await fetch(suggestUrl, { signal: AbortSignal.timeout(6000) });
    if (!sRes.ok) return null;
    const sData = await sRes.json();
    const candidates = (sData.results || []).filter((r) => r.dataType === 'guide' && r.guideid);
    if (candidates.length === 0) return null;

    const top = candidates[0];
    const gRes = await fetch(`${IFIXIT_API}/guides/${top.guideid}`, { signal: AbortSignal.timeout(6000) });
    if (!gRes.ok) return null;
    const guide = await gRes.json();

    return formatIfixitGuide(guide, candidates.slice(0, 4));
  } catch (err) {
    console.warn('iFixit API lookup skipped:', err.message);
    return null;
  }
}

async function fetchIfixitGuideById(guideId) {
  const gRes = await fetch(`${IFIXIT_API}/guides/${encodeURIComponent(guideId)}`, {
    signal: AbortSignal.timeout(6000),
  });
  if (!gRes.ok) {
    throw new Error(`iFixit guide ${guideId} not found`);
  }
  const guide = await gRes.json();
  return formatIfixitGuide(guide, []);
}

function formatIfixitGuide(guide, related) {
  const tools = (guide.tools || []).map((t) => t.text || t.wiki_title).filter(Boolean);
  const steps = (guide.steps || []).slice(0, 8).map((step, idx) => {
    const lines = (step.lines || []).map((l) => stripHtml(l.text_rendered || l.text_raw)).filter(Boolean);
    const mediaList = (step.media && Array.isArray(step.media.data) ? step.media.data : []);
    const firstImg = mediaList[0]
      ? (mediaList[0].medium || mediaList[0].standard || mediaList[0].large || mediaList[0].thumbnail)
      : (guide.image && (guide.image.medium || guide.image.standard || guide.image.thumbnail)) || null;

    return {
      stepNumber: idx + 1,
      title: step.title || `Step ${idx + 1}`,
      text: lines.join(' '),
      image: firstImg,
    };
  });

  const maxSec = Number(guide.time_required_max || 1800);
  const mins = Math.max(10, Math.round(maxSec / 60));

  return {
    guideId: String(guide.guideid),
    title: guide.title || 'Device Repair Guide',
    category: guide.category || 'Electronics',
    difficulty: guide.difficulty || 'Moderate',
    duration: `${mins} mins`,
    source: 'iFixit Public Repair Knowledge Base (CC BY-NC-SA)',
    summary: stripHtml(guide.summary || guide.introduction_rendered),
    coverImage: guide.image ? (guide.image.medium || guide.image.standard || guide.image.thumbnail) : null,
    tools: tools.length > 0 ? tools : ['Plastic Opening Tool', 'Precision Screwdriver Set'],
    modelLayers: [
      { id: 'power', label: '1. Power & Discharge Safety', note: 'Power down completely and disconnect battery/mains before opening.' },
      { id: 'casing', label: '2. Outer Housing / Fasteners', note: 'Keep screws mapped by size and pry gently with plastic spudger.' },
      { id: 'module', label: '3. Target Component Assembly', note: 'Inspect ribbon connectors and seating before closing.' },
    ],
    steps,
    relatedGuides: (related || []).map((r) => ({
      guideId: String(r.guideid),
      title: r.title,
      difficulty: r.difficulty || 'Moderate',
      category: r.category || 'Device',
      thumbnail: r.image ? (r.image['140x105'] || r.image.thumbnail) : null,
    })),
  };
}

const LANG_TEXT = {
  en: {
    kitchen_sink: "Oh, got it — looks like a kitchen sink water leakage! Don't worry, we can sort this out cleanly.",
    plumbing: "Got it, a plumbing water leak issue! No stress, let's get it sorted.",
    device: "Understood, that sounds like a device repair issue! I've pulled up a clear visual repair guide for you.",
    carpentry: "Got it, a door or carpentry alignment issue! Usually quick and easy to handle.",
    appliance: "Understood, an appliance airflow or maintenance issue! Let's check it safely.",
    pump: "Got it, a water pump suction or air-lock issue! Let's look at it step by step.",
    general: "Got it, I understood your issue clearly.",
    dangerPrefix: 'Hold on — safety first! This looks like a high-risk electrical or gas issue',
    dangerAsk: 'Self-repair is blocked to keep you safe. Should I appoint a verified KaamSetu fixer for you right now?',
    safeAsk: 'Would you like to try fixing it yourself first, or appoint a verified fixer?',
  },
  te: {
    kitchen_sink: 'ఓహ్, అర్థమైంది — కిచెన్ సింక్ దగ్గర నీళ్లు లీక్ అవుతున్నాయా! కంగారు పడకండి, దీన్ని సులభంగా సరిచేయొచ్చు.',
    plumbing: 'అర్థమైంది, ప్లంబింగ్ వాటర్ లీకేజ్ సమస్య! కంగారు పడకండి, మనం దీన్ని ఈజీగా క్లియర్ చేయొచ్చు.',
    device: 'అర్థమైంది, మీ ఫోన్ లేదా డివైస్ రిపేర్ సమస్య! మీకోసం క్లియర్ విజువల్ గైడ్ రెడీగా ఉంది.',
    carpentry: 'అర్థమైంది, డోర్ లేదా కార్పెంటరీ ఫిట్టింగ్ సమస్య! దీన్ని త్వరగా సరిచేయొచ్చు.',
    appliance: 'అర్థమైంది, ఏసీ లేదా అప్లయన్స్ సర్వీస్ సమస్య! సేఫ్‌గా చెక్ చేద్దాం.',
    pump: 'అర్థమైంది, వాటర్ పంప్ ఎయిర్-లాక్ లేదా ప్రైమింగ్ సమస్య! స్టెప్ బై స్టెప్ చూద్దాం.',
    general: 'అర్థమైంది, మీ సమస్య నాకు క్లియర్‌గా అర్థమైంది.',
    dangerPrefix: 'ఒక్క నిమిషం — సేఫ్టీ చాలా ముఖ్యం! ఇందులో హై-రిస్క్ ఎలక్ట్రికల్ లేదా గ్యాస్ ప్రమాదం ఉంది',
    dangerAsk: 'మీ భద్రత కోసం సెల్ఫ్-రిపేర్ ఆపబడింది. వెంటనే మన వెరిఫైడ్ కామ్‌సేతు ఫిక్సర్‌ని పంపించమంటారా?',
    safeAsk: 'మీరు దీన్ని మీరే సెల్ఫ్-ఫిక్స్ ట్రై చేస్తారా, లేక మన వెరిఫైడ్ ఫిక్సర్‌ని అపాయింట్ చేయమంటారా?',
  },
  hi: {
    kitchen_sink: 'अच्छा, समझ गया — किचन सिंक में पानी लीक हो रहा है! बिल्कुल चिंता मत कीजिए, हम इसे आराम से ठीक कर लेंगे।',
    plumbing: 'समझ गया, यह प्लंबिंग या पानी के लीकेज की समस्या है! कोई बात नहीं, इसे आसानी से ठीक कर सकते हैं।',
    device: 'समझ गया, यह आपके मोबाइल या डिवाइस की रिपेयर का मामला है! मैंने आपके लिए स्टेप-बाय-स्टेप गाइड तैयार कर ली है।',
    carpentry: 'समझ गया, यह दरवाज़े या कारपेंटरी फिटिंग की समस्या है! इसे जल्दी ठीक किया जा सकता है।',
    appliance: 'समझ गया, यह एसी या अप्लायंस की समस्या है! चलिए इसे सुरक्षित तरीके से देखते हैं।',
    pump: 'समझ गया, यह वॉटर पंप में एयर-लॉक की समस्या है! इसे स्टेप-बाय-स्टेप हल करते हैं।',
    general: 'जी हाँ, मैं आपकी समस्या अच्छे से समझ गया हूँ।',
    dangerPrefix: 'रुकिए — सुरक्षा सबसे पहले है! इसमें हाई-रिस्क बिजली या गैस का खतरा है',
    dangerAsk: 'आपकी सुरक्षा के लिए सेल्फ-रिपेयर बंद कर दिया गया है। क्या मैं अभी एक वेरिफाइड कामसेतु फिक्सर अपॉइंट कर दूँ?',
    safeAsk: 'क्या आप इसे खुद सेल्फ-फिक्स करना चाहेंगे, या किसी वेरिफाइड फिक्सर को अपॉइंट करना चाहेंगे?',
  },
};

function classifyLocally(description, language = 'en') {
  const text = String(description || '').trim();
  const lang = LANG_TEXT[language] ? language : 'en';
  const copy = LANG_TEXT[lang];
  const riskMatch = HIGH_RISK_PATTERNS.find((entry) => entry.pattern.test(text));
  const extraDanger = /(current|bijli|karant|vaayu|gas\s*smell|shock|taar\s*jal|spark)/i.test(text);

  if (riskMatch || extraDanger) {
    let category = 'Electrician';
    if (/gas|lpg|stove|cylinder|vaayu/i.test(text)) category = 'Plumbing';
    if (/compressor|refrigerant|geyser/i.test(text)) category = 'AC & Appliance Repair';

    return {
      category,
      issueTitle: text.slice(0, 72) || 'High-Risk Household Fault',
      riskLevel: 'danger',
      canDiy: false,
      safetyReason: riskMatch ? riskMatch.reason : 'Live electrical or gas hazards require a certified technician.',
      conversationalAck: `${copy.dangerPrefix}.`,
      selfFixQuestion: copy.dangerAsk,
      emergencySteps: [
        'Keep hands dry and keep children/pets away from the affected area.',
        category === 'Electrician'
          ? 'Switch OFF the main circuit breaker (MCB) at the distribution board immediately.'
          : 'Close the main shut-off valve / regulator and ventilate the room.',
        'Do not open live panels or attempt DIY wiring/gas sealing. Dispatch a certified KaamSetu cooperative fixer below.',
      ],
      ifixitQuery: null,
      builtinKey: null,
      suggestedBudgetInr: 250,
    };
  }

  // Electronics / phone / laptop / device queries -> match live iFixit API
  if (/\b(phone|iphone|android|samsung|pixel|oneplus|xiaomi|redmi|battery|screen|display|charging|port|laptop|macbook|keyboard|speaker|headphone|tablet|ipad|ps5|controller|mouse|mobile|fone)\b/i.test(text)) {
    return {
      category: 'AC & Appliance Repair',
      issueTitle: text.slice(0, 72) || 'Device / Electronics Repair',
      riskLevel: 'safe',
      canDiy: true,
      safetyReason: 'Low-voltage device repair is safe to attempt powered-off with insulated plastic pry tools.',
      conversationalAck: copy.device,
      selfFixQuestion: copy.safeAsk,
      emergencySteps: [],
      ifixitQuery: text,
      builtinKey: null,
      suggestedBudgetInr: 300,
    };
  }

  if (/\b(pump|borewell|motor|irrigation|agri|tullu)\b/i.test(text)) {
    return {
      category: 'Plumbing',
      issueTitle: text.slice(0, 72) || 'Water Pump Air-Lock Issue',
      riskLevel: 'caution',
      canDiy: true,
      safetyReason: 'Safe to prime only after switching off the electrical starter completely.',
      conversationalAck: copy.pump,
      selfFixQuestion: copy.safeAsk,
      emergencySteps: [],
      ifixitQuery: null,
      builtinKey: 'rural_pump',
      suggestedBudgetInr: 220,
    };
  }

  if (/(sink|tap|faucet|pipe|leak|drain|flush|toilet|shower|water|plumb|kitchen|rasoi|vantillu|neellu|paani|nal|kaarut|tapak)/i.test(text)) {
    const isKitchenSink = /(kitchen|sink|rasoi|vantillu)/i.test(text);
    return {
      category: 'Plumbing',
      issueTitle: isKitchenSink ? 'Kitchen Sink Water Leakage' : (text.slice(0, 72) || 'Household Plumbing Leak'),
      riskLevel: 'safe',
      canDiy: true,
      safetyReason: 'Shutting off the local angle valve makes sink trap & washer inspection safe for DIY.',
      conversationalAck: isKitchenSink ? copy.kitchen_sink : copy.plumbing,
      selfFixQuestion: copy.safeAsk,
      emergencySteps: [],
      ifixitQuery: null,
      builtinKey: 'plumbing',
      suggestedBudgetInr: 180,
    };
  }

  if (/\b(door|hinge|cabinet|shelf|wood|carpenter|lock|drawer|chair|table|bed|darwaza|talupu)\b/i.test(text)) {
    return {
      category: 'Carpenter',
      issueTitle: text.slice(0, 72) || 'Carpentry & Fitting Adjustment',
      riskLevel: 'safe',
      canDiy: true,
      safetyReason: 'Mechanical hinge and wood fitting repairs carry low risk with hand tools.',
      conversationalAck: copy.carpentry,
      selfFixQuestion: copy.safeAsk,
      emergencySteps: [],
      ifixitQuery: null,
      builtinKey: 'carpentry',
      suggestedBudgetInr: 150,
    };
  }

  if (/\b(ac|air\s*conditioner|fridge|refrigerator|washing\s*machine|microwave|cooler|filter|fan)\b/i.test(text)) {
    return {
      category: 'AC & Appliance Repair',
      issueTitle: text.slice(0, 72) || 'Appliance Filter & Airflow Check',
      riskLevel: 'caution',
      canDiy: true,
      safetyReason: 'Filter cleaning is safe when unplugged; sealed coolant or PCB faults require a verified technician.',
      conversationalAck: copy.appliance,
      selfFixQuestion: copy.safeAsk,
      emergencySteps: [],
      ifixitQuery: text,
      builtinKey: 'appliance',
      suggestedBudgetInr: 250,
    };
  }

  return {
    category: 'Plumbing',
    issueTitle: text.slice(0, 72) || 'General Home Maintenance',
    riskLevel: 'caution',
    canDiy: true,
    safetyReason: 'Proceed carefully with power/water isolated, or post a reverse-bid request to verified cooperative fixers.',
    conversationalAck: copy.general,
    selfFixQuestion: copy.safeAsk,
    emergencySteps: [],
    ifixitQuery: text,
    builtinKey: 'plumbing',
    suggestedBudgetInr: 180,
  };
}

/**
 * Call Gemini Free Tier API when GEMINI_API_KEY is configured in .env.
 */
async function callGeminiDiagnosis(description, imageBase64, language = 'en') {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const langName = language === 'te' ? 'Telugu' : language === 'hi' ? 'Hindi' : 'English';
  const parts = [
    {
      text: `You are KaamSetu Safety-First Repair AI for a cooperative household & device repair platform.
Analyze the user's issue${imageBase64 ? ' and attached photo' : ''}: "${description}".
Preferred user reply language: ${langName}.
Respond ONLY with strict JSON (no markdown fences) matching:
{
  "category": "Plumber" | "Electrician" | "Carpenter" | "AC & Appliance Repair",
  "issueTitle": "short clear title",
  "riskLevel": "safe" | "caution" | "danger",
  "canDiy": true | false,
  "safetyReason": "concise 1-sentence safety verdict in ${langName}",
  "conversationalAck": "warm 1-sentence recognition in ${langName}, e.g. Oh, a kitchen problem — sink water leakage!",
  "selfFixQuestion": "clear question in ${langName} asking if user wants to self-fix or appoint a fixer",
  "aiExplanation": "conversational, friendly 2-sentence voice-ready response in ${langName}",
  "emergencySteps": ["only if danger, immediate safe action steps"],
  "ifixitQuery": "short English search query if electronics/appliance DIY applies, else null",
  "toolsNeeded": ["tool1", "tool2"],
  "steps": [{"title": "Step title", "text": "Clear actionable instruction"}],
  "suggestedBudgetInr": 180
}
Safety rule: If live electrical wiring, switchboards, sparks, gas leaks, or refrigerant compressors are involved, set riskLevel="danger" and canDiy=false. Keep suggestedBudgetInr >= 60.`,
    },
  ];

  if (imageBase64 && imageBase64.includes(',')) {
    const [meta, data] = imageBase64.split(',');
    const mimeMatch = meta.match(/data:(.*?);base64/);
    parts.push({
      inline_data: {
        mime_type: mimeMatch ? mimeMatch[1] : 'image/jpeg',
        data,
      },
    });
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts }] }),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) return null;
  const json = await res.json();
  const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = raw.replace(/```json|```/g, '').trim();
  return JSON.parse(cleaned);
}

/**
 * Run multimodal diagnosis + Safety-Risk Gate + live iFixit guide lookup.
 */
async function diagnoseIssue({ description, imageBase64, language = 'en' }) {
  const localPlan = classifyLocally(description, language);
  let aiPlan = null;

  try {
    aiPlan = await callGeminiDiagnosis(description, imageBase64, language);
  } catch (err) {
    console.warn('Gemini fallback used:', err.message);
  }

  // Enforce deterministic safety floor even if LLM misses high-risk keywords
  const merged = aiPlan ? { ...localPlan, ...aiPlan } : localPlan;
  if (localPlan.riskLevel === 'danger') {
    merged.riskLevel = 'danger';
    merged.canDiy = false;
    merged.safetyReason = localPlan.safetyReason;
    merged.emergencySteps = localPlan.emergencySteps;
  }

  let guide = null;
  if (merged.canDiy) {
    const query = merged.ifixitQuery || description;
    if (query) {
      guide = await fetchIfixitGuide(query);
    }
    if (!guide && localPlan.builtinKey && BUILTIN_GUIDES[localPlan.builtinKey]) {
      guide = BUILTIN_GUIDES[localPlan.builtinKey];
    } else if (!guide && merged.steps && merged.steps.length > 0) {
      guide = {
        guideId: 'ai-generated-guide',
        title: merged.issueTitle,
        category: merged.category,
        difficulty: 'Moderate',
        duration: '20 mins',
        source: 'KaamSetu AI Visual Assistant',
        tools: merged.toolsNeeded || ['Basic Hand Tools'],
        modelLayers: [
          { id: 'prep', label: '1. Safety Isolation', note: 'Disconnect power/water before starting.' },
          { id: 'inspect', label: '2. Component Check', note: 'Inspect the visible fault point carefully.' },
          { id: 'verify', label: '3. Reassemble & Test', note: 'Test safely after reassembly.' },
        ],
        steps: merged.steps.map((s, i) => ({
          stepNumber: i + 1,
          title: s.title || `Step ${i + 1}`,
          text: s.text,
          image: '/guides/plumbing.svg',
        })),
        relatedGuides: [],
      };
    }
  }

  const budget = Math.max(60, Number(merged.suggestedBudgetInr || 150));
  const aiReply =
    merged.aiExplanation ||
    `${merged.conversationalAck} ${merged.selfFixQuestion}`;

  return {
    engine: aiPlan ? 'gemini-vision + ifixit-api' : (guide && guide.source.includes('iFixit') ? 'kaamsetu-safety-gate + ifixit-api' : 'kaamsetu-safety-gate'),
    language,
    category: merged.category === 'Plumbing' ? 'Plumber' : merged.category,
    issueTitle: merged.issueTitle,
    riskLevel: merged.riskLevel,
    canDiy: merged.canDiy,
    safetyReason: merged.safetyReason,
    conversationalAck: merged.conversationalAck,
    selfFixQuestion: merged.selfFixQuestion,
    aiReply,
    emergencySteps: merged.emergencySteps || [],
    guide,
    suggestedBudgetInr: budget,
    summaryForFixer: `[${merged.riskLevel.toUpperCase()}] ${merged.issueTitle} — ${description}${imageBase64 ? ' (Issue photo attached)' : ''}`,
  };
}

module.exports = { diagnoseIssue, fetchIfixitGuideById };

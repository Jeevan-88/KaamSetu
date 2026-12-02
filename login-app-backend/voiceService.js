const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

// Conversational pace (+10% to +12%) tuned for crisp, natural human speech across 8 Indian languages.
// Note: pa-IN is absent in Edge Neural TTS, so Punjabi cleanly uses the Hindi neural voice (hi-IN)
// with phonetic Devanagari/Latin guidance where needed.
const VOICE_MAP = {
  female: {
    en: { voice: 'en-IN-NeerjaExpressiveNeural', rate: '+11%', pitch: '+0Hz', fallbackVoice: 'en-IN-NeerjaNeural' },
    hi: { voice: 'hi-IN-SwaraNeural', rate: '+12%', pitch: '+0Hz' },
    te: { voice: 'te-IN-ShrutiNeural', rate: '+10%', pitch: '+0Hz' },
    mr: { voice: 'mr-IN-AarohiNeural', rate: '+11%', pitch: '+0Hz' },
    kn: { voice: 'kn-IN-SapnaNeural', rate: '+10%', pitch: '+0Hz' },
    ta: { voice: 'ta-IN-PallaviNeural', rate: '+10%', pitch: '+0Hz' },
    ml: { voice: 'ml-IN-SobhanaNeural', rate: '+10%', pitch: '+0Hz' },
    pa: { voice: 'hi-IN-SwaraNeural', rate: '+12%', pitch: '+1Hz', isFallbackFor: 'pa-IN' },
  },
  male: {
    en: { voice: 'en-IN-PrabhatNeural', rate: '+10%', pitch: '-1Hz' },
    hi: { voice: 'hi-IN-MadhurNeural', rate: '+11%', pitch: '-1Hz' },
    te: { voice: 'te-IN-MohanNeural', rate: '+10%', pitch: '-1Hz' },
    mr: { voice: 'mr-IN-ManoharNeural', rate: '+10%', pitch: '-1Hz' },
    kn: { voice: 'kn-IN-GaganNeural', rate: '+10%', pitch: '-1Hz' },
    ta: { voice: 'ta-IN-ValluvarNeural', rate: '+10%', pitch: '-1Hz' },
    ml: { voice: 'ml-IN-MidhunNeural', rate: '+10%', pitch: '-1Hz' },
    pa: { voice: 'hi-IN-MadhurNeural', rate: '+11%', pitch: '+0Hz', isFallbackFor: 'pa-IN' },
  },
};

const SUPPORTED_VOICE_LANGUAGES = ['en', 'hi', 'te', 'mr', 'kn', 'ta', 'pa', 'ml'];

const audioCache = new Map();

function sanitizeSpeechText(text) {
  return String(text || '')
    .replace(/[*_`#>\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Synthesize a single text segment into an MP3 Buffer using Edge Neural TTS.
 */
async function synthesizeSegment(text, langKey, persona = 'female') {
  const clean = sanitizeSpeechText(text);
  if (!clean) return Buffer.alloc(0);

  const profile = (VOICE_MAP[persona] || VOICE_MAP.female)[langKey] || VOICE_MAP.female.en;
  const tts = new MsEdgeTTS();

  try {
    await tts.setMetadata(profile.voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(clean, {
      rate: profile.rate,
      pitch: profile.pitch,
    });
    const chunks = [];
    for await (const chunk of audioStream) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  } finally {
    try {
      tts.close();
    } catch {
      // Ignore close cleanup errors
    }
  }
}

/**
 * Synthesize warm neural speech (single language or stitched trilingual welcome).
 */
async function synthesizeSpeech({ text, language = 'en', persona = 'female', segments }) {
  const cacheKey = JSON.stringify({ text, language, persona, segments });
  if (audioCache.has(cacheKey)) {
    return audioCache.get(cacheKey);
  }

  let buffers = [];
  if (Array.isArray(segments) && segments.length > 0) {
    for (const seg of segments) {
      const buf = await synthesizeSegment(seg.text, seg.language || 'en', persona);
      if (buf.length > 0) buffers.push(buf);
    }
  } else if (language === 'trilingual') {
    const trilingualSegments = [
      {
        language: 'en',
        text: 'Hi! Welcome to KaamSetu. Which language are you comfortable with — English,',
      },
      {
        language: 'te',
        text: 'మీరు తెలుగులో మాట్లాడతారా,',
      },
      {
        language: 'hi',
        text: 'या फिर आप हिंदी में बात करना पसंद करेंगे?',
      },
    ];
    for (const seg of trilingualSegments) {
      const buf = await synthesizeSegment(seg.text, seg.language, persona);
      if (buf.length > 0) buffers.push(buf);
    }
  } else {
    const buf = await synthesizeSegment(text, language, persona);
    if (buf.length > 0) buffers.push(buf);
  }

  const combined = Buffer.concat(buffers);
  if (combined.length > 0 && audioCache.size < 80) {
    audioCache.set(cacheKey, combined);
  }
  return combined;
}

module.exports = {
  synthesizeSpeech,
  VOICE_MAP,
  SUPPORTED_VOICE_LANGUAGES,
};

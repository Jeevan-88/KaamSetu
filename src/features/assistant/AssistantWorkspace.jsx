import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Axios from 'axios';
import { io } from 'socket.io-client';
import {
  Box,
  Container,
  Grid,
  Typography,
  Alert,
  Checkbox,
  CircularProgress,
} from '@mui/material';
import HomeIcon from '@mui/icons-material/Home';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import EventNoteIcon from '@mui/icons-material/EventNote';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import SendIcon from '@mui/icons-material/Send';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import BuildIcon from '@mui/icons-material/Build';
import ShieldIcon from '@mui/icons-material/Shield';
import GavelIcon from '@mui/icons-material/Gavel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import MenuIcon from '@mui/icons-material/Menu';
import ChecklistIcon from '@mui/icons-material/Checklist';
import LockIcon from '@mui/icons-material/Lock';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import MyLocationIcon from '@mui/icons-material/MyLocation';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import logoImg from '../../media/logo.png';
import RazorpayCheckoutModal from '../payments/RazorpayCheckoutModal';
import CurvedCameraModal from '../camera/CurvedCameraModal';
import PhotoAnnotationOverlay from '../shared/PhotoAnnotationOverlay';
import BidChatPanel from '../shared/BidChatPanel';
import { API_BASE_URL } from '../../config';
import '../kaamsetu.css';

const UI_COPY = {
  en: {
    speechLocale: 'en-IN',
    voicePromptLang: 'English',
    pillLabel: 'English',
    askProblemLine1: 'Please describe your issue',
    askProblemLine2: 'Talk hands-free (5s pause submits) or type below',
    placeholder: 'Speak or type your issue (e.g. phone, sink leak)...',
    choiceSelfFix: 'TRY! DIY!',
    choiceSelfFixSub: 'Guide me step by step',
    choiceFixer: 'Appoint a Fixer',
    speakPrompt: 'Welcome to KaamSetu. Please tell me what issue or repair you need help with today.',
    ttsPrompt: 'Welcome to KaamSetu. Please tell me what issue or repair you need help with today.',
  },
  hi: {
    speechLocale: 'hi-IN',
    voicePromptLang: 'Hindi',
    pillLabel: 'हिन्दी (Hindi)',
    askProblemLine1: 'कृपया अपनी समस्या बताएं',
    askProblemLine2: 'बेझिझक बोलें (5 सेकंड रुकने पर अपने आप भेज देगा) या नीचे लिखें',
    placeholder: 'बोलें या लिखें (जैसे: किचन सिंक लीक, iQOO Neo 9 Pro)...',
    choiceSelfFix: 'TRY! DIY!',
    choiceSelfFixSub: 'खुद कोशिश करें, मैं साथ गाइड करूँगा',
    choiceFixer: 'Appoint a Fixer',
    speakPrompt: 'कामसेतु में आपका स्वागत है। कृपया बताइए, आज आपको किस समस्या या रिपेयर में मदद चाहिए?',
    ttsPrompt: 'कामसेतु में आपका स्वागत है। कृपया बताइए, आज आपको किस समस्या या रिपेयर में मदद चाहिए?',
  },
  te: {
    speechLocale: 'te-IN',
    voicePromptLang: 'Telugu',
    pillLabel: 'తెలుగు (Telugu)',
    askProblemLine1: 'దయచేసి మీ సమస్యను చెప్పండి',
    askProblemLine2: 'సహజంగా మాట్లాడండి (5 సెకన్ల విరామం తర్వాత పంపుతుంది) లేదా టైప్ చేయండి',
    placeholder: 'మీ సమస్య చెప్పండి లేదా టైప్ చేయండి (ఉదా: కిచెన్ సింక్ లీకేజ్)...',
    choiceSelfFix: 'TRY! DIY!',
    choiceSelfFixSub: 'మీరే ప్రయత్నించండి, నేను గైడ్ చేస్తాను',
    choiceFixer: 'Appoint a Fixer',
    speakPrompt: 'కామ్‌సేతుకు స్వాగతం. దయచేసి చెప్పండి, ఈరోజు మీకు ఏ సమస్య లేదా రిపేర్‌లో సహాయం కావాలి?',
    ttsPrompt: 'కామ్‌సేతుకు స్వాగతం. దయచేసి చెప్పండి, ఈరోజు మీకు ఏ సమస్య లేదా రిపేర్‌లో సహాయం కావాలి?',
  },
  mr: {
    speechLocale: 'mr-IN',
    voicePromptLang: 'Marathi',
    pillLabel: 'मराठी (Marathi)',
    askProblemLine1: 'कृपया तुमची समस्या सांगा',
    askProblemLine2: 'मोकळेपणाने बोला (5 सेकंद थांबल्यावर आपोआप पाठवले जाईल) किंवा टाइप करा',
    placeholder: 'तुमची समस्या बोला किंवा टाइप करा (उदा. सिंक गळती, फ्रिज)...',
    choiceSelfFix: 'TRY! DIY!',
    choiceSelfFixSub: 'स्वतः करून पहा, मी मार्गदर्शन करीन',
    choiceFixer: 'Appoint a Fixer',
    speakPrompt: 'कामसेतूमध्ये आपले स्वागत आहे. कृपया सांगा, आज तुम्हाला कोणत्या दुरुस्तीसाठी मदत हवी आहे?',
    ttsPrompt: 'कामसेतूमध्ये आपले स्वागत आहे. कृपया सांगा, आज तुम्हाला कोणत्या दुरुस्तीसाठी मदत हवी आहे?',
  },
  kn: {
    speechLocale: 'kn-IN',
    voicePromptLang: 'Kannada',
    pillLabel: 'ಕನ್ನಡ (Kannada)',
    askProblemLine1: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ತಿಳಿಸಿ',
    askProblemLine2: 'ಸಹಜವಾಗಿ ಮಾತನಾಡಿ (5 ಸೆಕೆಂಡ್ ಮೌನದ ನಂತರ ಕಳುಹಿಸುತ್ತದೆ) ಅಥವಾ ಟೈಪ್ ಮಾಡಿ',
    placeholder: 'ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಹೇಳಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ...',
    choiceSelfFix: 'TRY! DIY!',
    choiceSelfFixSub: 'ನೀವೇ ಪ್ರಯತ್ನಿಸಿ, ನಾನು ಮಾರ್ಗದರ್ಶನ ನೀಡುತ್ತೇನೆ',
    choiceFixer: 'Appoint a Fixer',
    speakPrompt: 'ಕಾಮ್‌ಸೇತುವಿಗೆ ಸ್ವಾಗತ. ದಯವಿಟ್ಟು ತಿಳಿಸಿ, ಇಂದು ನಿಮಗೆ ಯಾವ ಸಮಸ್ಯೆ ಅಥವಾ ರಿಪೇರಿಯಲ್ಲಿ ಸಹಾಯ ಬೇಕು?',
    ttsPrompt: 'ಕಾಮ್‌ಸೇತುವಿಗೆ ಸ್ವಾಗತ. ದಯವಿಟ್ಟು ತಿಳಿಸಿ, ಇಂದು ನಿಮಗೆ ಯಾವ ಸಮಸ್ಯೆ ಅಥವಾ ರಿಪೇರಿಯಲ್ಲಿ ಸಹಾಯ ಬೇಕು?',
  },
  ta: {
    speechLocale: 'ta-IN',
    voicePromptLang: 'Tamil',
    pillLabel: 'தமிழ் (Tamil)',
    askProblemLine1: 'தயவுசெய்து உங்கள் பிரச்சனையை கூறுங்கள்',
    askProblemLine2: 'இயல்பாகப் பேசுங்கள் (5 வினாடி இடைவெளிக்குப் பின் அனுப்பும்) அல்லது தட்டச்சு செய்யவும்',
    placeholder: 'உங்கள் பிரச்சனையை பேசவும் அல்லது தட்டச்சு செய்யவும்...',
    choiceSelfFix: 'TRY! DIY!',
    choiceSelfFixSub: 'நீங்களே முயற்சிக்கவும், நான் வழிகாட்டுகிறேன்',
    choiceFixer: 'Appoint a Fixer',
    speakPrompt: 'காம்சேதுவிற்கு வரவேற்கிறோம். இன்று எந்தப் பிரச்சனை அல்லது பழுதுபார்ப்பிற்கு உதவி வேண்டும் என்பதைக் கூறுங்கள்.',
    ttsPrompt: 'காம்சேதுவிற்கு வரவேற்கிறோம். இன்று எந்தப் பிரச்சனை அல்லது பழுதுபார்ப்பிற்கு உதவி வேண்டும் என்பதைக் கூறுங்கள்.',
  },
  pa: {
    speechLocale: 'pa-IN',
    voicePromptLang: 'Punjabi',
    pillLabel: 'ਪੰਜਾਬੀ (Punjabi)',
    askProblemLine1: 'ਕਿਰਪਾ ਕਰਕੇ ਆਪਣੀ ਸਮੱਸਿਆ ਦੱਸੋ',
    askProblemLine2: 'ਬੇਝਿਜਕ ਬੋਲੋ (5 ਸਕਿੰਟ ਰੁਕਣ ਤੇ ਭੇਜ ਦਿੱਤਾ ਜਾਵੇਗਾ) ਜਾਂ ਹੇਠਾਂ ਲਿਖੋ',
    placeholder: 'ਆਪਣੀ ਸਮੱਸਿਆ ਬੋਲੋ ਜਾਂ ਲਿਖੋ (ਜਿਵੇਂ: ਸਿੰਕ ਲੀਕ, ਫੋਨ)...',
    choiceSelfFix: 'TRY! DIY!',
    choiceSelfFixSub: 'ਆਪ ਕੋਸ਼ਿਸ਼ ਕਰੋ, ਮੈਂ ਗਾਈਡ ਕਰਾਂਗਾ',
    choiceFixer: 'Appoint a Fixer',
    speakPrompt: 'ਕਾਮਸੇਤੂ ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਦੱਸੋ, ਅੱਜ ਤੁਹਾਨੂੰ ਕਿਸ ਸਮੱਸਿਆ ਵਿੱਚ ਮਦਦ ਚਾਹੀਦੀ ਹੈ?',
    ttsPrompt: 'कामसेतु में आपका सुआगत है। दस्सो अज्ज तुहानू किस समस्या विच मदद चाहीदी है?',
  },
  ml: {
    speechLocale: 'ml-IN',
    voicePromptLang: 'Malayalam',
    pillLabel: 'മലയാളം (Malayalam)',
    askProblemLine1: 'ദയവായി നിങ്ങളുടെ പ്രശ്നം പറയൂ',
    askProblemLine2: 'സ്വാഭാവികമായി സംസാരിക്കൂ (5 സെക്കൻഡ് നിശബ്ദതയ്ക്ക് ശേഷം അയയ്ക്കും) അല്ലെങ്കിൽ ടൈപ്പ് ചെയ്യൂ',
    placeholder: 'നിങ്ങളുടെ പ്രശ്നം സംസാരിക്കുകയോ ടൈപ്പ് ചെയ്യുകയോ ചെയ്യൂ...',
    choiceSelfFix: 'TRY! DIY!',
    choiceSelfFixSub: 'സ്വയം ശ്രമിക്കൂ, ഞാൻ സഹായിക്കാം',
    choiceFixer: 'Appoint a Fixer',
    speakPrompt: 'കാംസേതുവിലേക്ക് സ്വാഗതം. ഇന്ന് ഏത് പ്രശ്നത്തിനോ റിപ്പയറിനോ ആണ് സഹായം വേണ്ടത് എന്ന് പറയൂ.',
    ttsPrompt: 'കാംസേതുവിലേക്ക് സ്വാഗതം. ഇന്ന് ഏത് പ്രശ്നത്തിനോ റിപ്പയറിനോ ആണ് സഹായം വേണ്ടത് എന്ന് പറയൂ.',
  },
};

const SAMPLE_PROMPTS = {
  en: ['iQOO Neo 9 Pro', 'Kitchen sink water leaking', 'Switchboard wire sparking'],
  te: ['కిచెన్ సింక్ వాటర్ లీకేజ్', 'iQOO Neo 9 Pro', 'Switchboard wire sparking'],
  hi: ['किचन सिंक से पानी लीक हो रहा है', 'iQOO Neo 9 Pro', 'स्विचबोर्ड से चिंगारी निकल रही है'],
  mr: ['किचन सिंक गळती होत आहे', 'iQOO Neo 9 Pro', 'Switchboard wire sparking'],
  kn: ['ಅಡುಗೆ ಮನೆ ಸಿಂಕ್ ಸೋರಿಕೆ', 'iQOO Neo 9 Pro', 'Switchboard wire sparking'],
  ta: ['சமையலறை சிங்க் நீர் கசிவு', 'iQOO Neo 9 Pro', 'Switchboard wire sparking'],
  pa: ['ਰਸੋਈ ਦੇ ਸਿੰਕ ਤੋਂ ਪਾਣੀ ਲੀਕ', 'iQOO Neo 9 Pro', 'Switchboard wire sparking'],
  ml: ['അടുക്കള സിങ്ക് പൈപ്പ് ചോർച്ച', 'iQOO Neo 9 Pro', 'Switchboard wire sparking'],
};

const TIME_SLOTS = ['09:00', '11:00', '14:00', '16:00'];
const VOICE_SILENCE_MS = 5000;

const AssistantWorkspace = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const storedUser = localStorage.getItem('u_username') || 'demo_user';

  // Stages: 'language' -> 'describe' -> 'clarify' -> 'choice' -> 'diy' | 'dispatch' | 'bids'
  const [stage, setStage] = useState('language');
  const [language, setLanguage] = useState('en');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [sessionId, setSessionId] = useState(null);
  const [inputValue, setInputValue] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [diagnosis, setDiagnosis] = useState(null);

  // Curved camera & checklist drawer state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraTarget, setCameraTarget] = useState('issue'); // 'issue' | 'step'
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [checklistItems, setChecklistItems] = useState([]);

  // Step coaching inside the unified minimal voice-AI chat stage
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [diyCoachText, setDiyCoachText] = useState('');
  const [diyCompletedAll, setDiyCompletedAll] = useState(false);
  const [verifyingStep, setVerifyingStep] = useState(false);
  const [diyAttemptSummary, setDiyAttemptSummary] = useState('');

  // Voice AI + 5s Pause VAD state
  const [listening, setListening] = useState(false);
  const [silenceSecondsLeft, setSilenceSecondsLeft] = useState(null);
  const [speaking, setSpeaking] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [handsFreeActive, setHandsFreeActive] = useState(false);
  const [voicePersona, setVoicePersona] = useState('female');
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);
  const speechBufferRef = useRef('');
  const audioRef = useRef(null);
  const audioUrlRef = useRef(null);
  const handsFreeRef = useRef(false);
  const startListeningRef = useRef(null);
  const speechSeqRef = useRef(0);
  const ttsAbortRef = useRef(null);
  const speakingRef = useRef(false);
  const lastSpokenRef = useRef({ key: '', at: 0 });
  const stage1SpokenRef = useRef(false);
  const requestLockRef = useRef(false);

  useEffect(() => {
    handsFreeRef.current = handsFreeActive;
  }, [handsFreeActive]);

  // Reverse-bid & privacy-safe post-acceptance address drop state
  const [budget, setBudget] = useState(200);
  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [preferredSlot, setPreferredSlot] = useState('11:00');
  const [myBids, setMyBids] = useState([]);
  const [postingBid, setPostingBid] = useState(false);
  const [payModalBid, setPayModalBid] = useState(null);
  const [addressDrafts, setAddressDrafts] = useState({});
  const [landmarkDrafts, setLandmarkDrafts] = useState({});
  const [addressGpsDrafts, setAddressGpsDrafts] = useState({});

  const stopActiveVoice = useCallback(() => {
    speechSeqRef.current += 1;
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    speakingRef.current = false;
    setSpeaking(false);
  }, []);

  const speakBrowserFallback = useCallback((text, langCode = 'en-IN', expectedSeq) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
    if (expectedSeq && expectedSeq !== speechSeqRef.current) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = langCode;
      const voices = window.speechSynthesis.getVoices();
      const prefix = langCode.split('-')[0];
      const match =
        voices.find((v) => v.lang.toLowerCase().startsWith(langCode.toLowerCase())) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (match) utter.voice = match;
      utter.rate = 0.98;
      utter.onstart = () => {
        speakingRef.current = true;
        setSpeaking(true);
      };
      utter.onend = () => {
        speakingRef.current = false;
        setSpeaking(false);
      };
      utter.onerror = () => {
        speakingRef.current = false;
        setSpeaking(false);
      };
      window.speechSynthesis.speak(utter);
    } catch {
      speakingRef.current = false;
      setSpeaking(false);
    }
  }, []);

  const speakText = useCallback(
    async (text, langOrLocale = 'en-IN') => {
      if (!voiceReplyEnabled) return;
      const rawCode = String(langOrLocale || 'en').toLowerCase();
      const langKey =
        rawCode === 'trilingual'
          ? 'trilingual'
          : rawCode.startsWith('te')
          ? 'te'
          : rawCode.startsWith('hi')
          ? 'hi'
          : rawCode.startsWith('mr')
          ? 'mr'
          : rawCode.startsWith('kn')
          ? 'kn'
          : rawCode.startsWith('ta')
          ? 'ta'
          : rawCode.startsWith('pa')
          ? 'pa'
          : rawCode.startsWith('ml')
          ? 'ml'
          : 'en';

      const cleanText = String(text || '').trim();
      if (langKey !== 'trilingual' && !cleanText) return;

      const dedupeKey = `${langKey}:${cleanText}`;
      const now = Date.now();
      if (lastSpokenRef.current.key === dedupeKey && now - lastSpokenRef.current.at < 1400) {
        return;
      }
      lastSpokenRef.current = { key: dedupeKey, at: now };

      // Pause active speech recognition so AI speaker audio never triggers a self-echo turn
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }

      stopActiveVoice();
      const mySeq = ++speechSeqRef.current;
      const controller = new AbortController();
      ttsAbortRef.current = controller;

      try {
        speakingRef.current = true;
        setSpeaking(true);
        const res = await Axios.post(
          `${API_BASE_URL}/api/voice/speak`,
          { text: cleanText, language: langKey, persona: voicePersona },
          { responseType: 'blob', signal: controller.signal }
        );
        if (mySeq !== speechSeqRef.current) return;

        const url = URL.createObjectURL(res.data);
        if (mySeq !== speechSeqRef.current) {
          URL.revokeObjectURL(url);
          return;
        }
        audioUrlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => {
          if (audioUrlRef.current === url) {
            URL.revokeObjectURL(url);
            audioUrlRef.current = null;
          }
          if (mySeq !== speechSeqRef.current) return;
          speakingRef.current = false;
          setSpeaking(false);
          if (handsFreeRef.current && startListeningRef.current) {
            setTimeout(() => {
              if (handsFreeRef.current && startListeningRef.current && !speakingRef.current) {
                startListeningRef.current(true);
              }
            }, 450);
          }
        };
        audio.onerror = () => {
          speakingRef.current = false;
          setSpeaking(false);
        };
        await audio.play();
        setNeedsAudioUnlock(false);
      } catch (err) {
        if (
          mySeq !== speechSeqRef.current ||
          err?.name === 'AbortError' ||
          err?.name === 'CanceledError' ||
          Axios.isCancel?.(err)
        ) {
          return;
        }
        speakingRef.current = false;
        setSpeaking(false);
        if (err && err.name === 'NotAllowedError') {
          setNeedsAudioUnlock(true);
          return;
        }
        if (cleanText) {
          speakBrowserFallback(cleanText, langKey === 'trilingual' ? 'en-IN' : langOrLocale, mySeq);
        }
      } finally {
        if (ttsAbortRef.current === controller) {
          ttsAbortRef.current = null;
        }
      }
    },
    [voiceReplyEnabled, voicePersona, stopActiveVoice, speakBrowserFallback]
  );

  // Auto-speak warm trilingual neural welcome once per Stage 1 landing
  useEffect(() => {
    if (stage !== 'language') {
      stage1SpokenRef.current = false;
      return;
    }
    if (stage1SpokenRef.current) return;
    const timer = setTimeout(() => {
      if (!stage1SpokenRef.current) {
        stage1SpokenRef.current = true;
        speakText('', 'trilingual');
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [stage, speakText]);

  const clearVoiceTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    setSilenceSecondsLeft(null);
  }, []);

  useEffect(() => {
    return () => {
      stopActiveVoice();
      clearVoiceTimers();
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
    };
  }, [stopActiveVoice, clearVoiceTimers]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('tab') === 'bids') {
      setSidebarOpen(true);
      setStage('bids');
    }
  }, [location.search]);

  const fetchMyBids = useCallback(async () => {
    try {
      const res = await Axios.get(`${API_BASE_URL}/api/bids`, {
        params: { u_username: storedUser },
      });
      setMyBids(res.data || []);
    } catch (err) {
      console.error('Could not load bids:', err);
    }
  }, [storedUser]);

  useEffect(() => {
    fetchMyBids();
    const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
    const refresh = () => fetchMyBids();
    socket.on('bid:new', refresh);
    socket.on('bid:updated', refresh);
    socket.on('bid:accepted', refresh);
    socket.on('bid:address_shared', refresh);
    socket.on('job:completed', (job) => {
      if (job && job.u_username === storedUser) {
        toast.info(`Work marked complete for ${job.title}! Scan UPI QR to pay ₹${job.finalAmount || job.customerBudget}.`);
      }
      fetchMyBids();
    });
    socket.on('payment:settled', refresh);
    return () => socket.disconnect();
  }, [fetchMyBids, storedUser]);

  const startFreshIssueFlow = (targetLang = language, announceVoice = true) => {
    const chosen = UI_COPY[targetLang] ? targetLang : 'en';
    setLanguage(chosen);
    setSidebarOpen(true);
    setStage('describe');
    setSessionId(null);
    setDiagnosis(null);
    setChecklistItems([]);
    setChecklistOpen(false);
    setDiyCoachText('');
    setDiyCompletedAll(false);
    setDiyAttemptSummary('');
    setImagePreview(null);
    setInputValue('');
    const nextCopy = UI_COPY[chosen];
    setChatHistory([{ sender: 'ai', text: nextCopy.speakPrompt }]);
    if (announceVoice) {
      speakText(nextCopy.ttsPrompt || nextCopy.speakPrompt, chosen);
    }
  };

  const handleSelectLanguage = (langKey) => {
    startFreshIssueFlow(langKey, true);
  };

  const runDiagnosis = async (rawText, overrideImage = null) => {
    const text = (rawText !== undefined ? rawText : inputValue).trim();
    const imgToSend = overrideImage || imagePreview;
    if ((!text && !imgToSend) || requestLockRef.current) return;

    const userBubbleText = text || 'Shared issue photo via KaamSetu camera';
    setChatHistory((prev) => [...prev, { sender: 'user', text: userBubbleText }]);
    setInputValue('');
    requestLockRef.current = true;
    setLoading(true);
    try {
      const res = await Axios.post(`${API_BASE_URL}/api/ai/chat`, {
        sessionId,
        u_username: storedUser,
        message: text || 'Inspect attached hardware issue photo',
        imageBase64: imgToSend,
        language,
      });
      const data = res.data;
      if (data.sessionId) setSessionId(data.sessionId);
      setDiagnosis(data);
      setChecklistItems(data.quickChecklist || []);
      setActiveStepIdx(0);
      setDiyCoachText('');
      setDiyCompletedAll(false);
      setBudget(Math.max(60, data.suggestedBudgetInr || 180));
      setChatHistory((prev) => [...prev, { sender: 'ai', text: data.aiReply }]);

      if (data.mode === 'clarify') {
        setStage('clarify');
      } else {
        setStage('choice');
      }
      speakText(data.ttsText || data.aiReply, language);
    } catch (err) {
      toast.error('AI Diagnosis failed. Please check backend connection.');
    } finally {
      requestLockRef.current = false;
      setLoading(false);
    }
  };

  const handleChooseSelfFix = async () => {
    if (!diagnosis) return;
    if (!diagnosis.canDiy) {
      toast.warning('Safety-Risk Gate blocked DIY for this fault. Dispatching verified fixer instead.');
      setStage('dispatch');
      return;
    }
    setActiveStepIdx(0);
    setDiyCompletedAll(false);
    setStage('diy');
    await handleDiyConversationalInput('Let us do DIY together. Guide me conversationally through the first step.');
  };

  const handleChooseFixer = () => {
    setHandsFreeActive(false);
    setStage('dispatch');
    const fixerMsg =
      language === 'te'
        ? 'మీ బడ్జెట్‌ను సెట్ చేయండి, మేము వెరిఫైడ్ ఫిక్సర్లకు పంపిస్తాము.'
        : language === 'hi'
        ? 'अपना बजट सेट करें, हम वेरिफाइड फिक्सर्स को अनुरोध भेज रहे हैं।'
        : 'Set your fair cooperative budget starting from 60 rupees to notify matching fixers safely.';
    speakText(fixerMsg, language);
  };

  const handleDiyConversationalInput = async (rawText) => {
    const text = String(rawText || '').trim();
    if (!text || requestLockRef.current) return;
    setChatHistory((prev) => [...prev, { sender: 'user', text }]);
    setInputValue('');
    requestLockRef.current = true;
    setLoading(true);
    try {
      const res = await Axios.post(`${API_BASE_URL}/api/ai/diy-turn`, {
        sessionId,
        stepNo: activeStepIdx + 1,
        message: text,
        language,
      });
      const data = res.data;
      if (data.sessionId) setSessionId(data.sessionId);
      setDiagnosis(data);

      if (data.mode === 'appoint_fixer_required' || !data.canDiy) {
        setDiyCoachText(data.aiReply);
        setStage('choice');
        speakText(data.ttsText || data.aiReply, language);
        return;
      }

      if (typeof data.activeStepIdx === 'number') {
        setActiveStepIdx(data.activeStepIdx);
      }
      if (data.diySolved || data.mode === 'diy_solved') {
        setDiyCompletedAll(true);
      }
      const reply = data.aiReply || 'Got it. Shall we continue?';
      setDiyCoachText(reply);
      setChatHistory((prev) => [...prev, { sender: 'ai', text: reply }]);
      speakText(data.ttsText || reply, language);
    } catch {
      toast.error('Could not reach DIY voice coach.');
    } finally {
      requestLockRef.current = false;
      setLoading(false);
    }
  };

  const handleTextOrVoiceSubmit = (rawText) => {
    const text = (rawText !== undefined ? rawText : inputValue).trim();
    if (!text) return;

    if (stage === 'language') {
      const lower = text.toLowerCase();
      if (/telugu|తెలుగు/.test(lower)) return handleSelectLanguage('te');
      if (/hindi|हिन्दी|हिंदी/.test(lower)) return handleSelectLanguage('hi');
      if (/marathi|मराठी/.test(lower)) return handleSelectLanguage('mr');
      if (/kannada|ಕನ್ನಡ/.test(lower)) return handleSelectLanguage('kn');
      if (/tamil|தமிழ்/.test(lower)) return handleSelectLanguage('ta');
      if (/punjabi|ਪੰਜਾਬੀ/.test(lower)) return handleSelectLanguage('pa');
      if (/malayalam|മലയാളം/.test(lower)) return handleSelectLanguage('ml');
      return handleSelectLanguage('en');
    }

    if (stage === 'choice') {
      const lower = text.toLowerCase();
      if (/(fixer|appoint|book|technician|someone|call|ఫిక్సర్|फिक्सर)/.test(lower)) {
        setInputValue('');
        return handleChooseFixer();
      }
      if (/(self|myself|diy|own|fix it|try|సెల్ఫ్|నేనే|खुद)/.test(lower)) {
        setInputValue('');
        return handleChooseSelfFix();
      }
    }

    if (stage === 'diy') {
      return handleDiyConversationalInput(text);
    }

    return runDiagnosis(text);
  };

  const stageRef = useRef(stage);
  const languageRef = useRef(language);
  const handleTextOrVoiceSubmitRef = useRef(null);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  // Continuous hands-free speech recognition with 5-second (5000ms) silence window before submission
  const startContinuousListening = useCallback((isAutoRearm = false) => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      if (!isAutoRearm) {
        toast.info('Voice recognition works in Chrome or Edge. You can type or snap a camera photo anytime.');
      }
      setHandsFreeActive(false);
      return;
    }
    if (stageRef.current === 'dispatch' || stageRef.current === 'bids') return;

    stopActiveVoice();
    const recognition = new SpeechRecognition();
    const curLang = languageRef.current;
    recognition.lang = stageRef.current === 'language' ? 'en-IN' : (UI_COPY[curLang]?.speechLocale || 'en-IN');
    recognition.continuous = true;
    recognition.interimResults = true;
    speechBufferRef.current = '';

    const resetSilenceDeadline = () => {
      clearVoiceTimers();
      let secs = Math.round(VOICE_SILENCE_MS / 1000);
      setSilenceSecondsLeft(secs);
      countdownIntervalRef.current = setInterval(() => {
        secs -= 1;
        setSilenceSecondsLeft(secs > 0 ? secs : 0);
      }, 1000);

      silenceTimerRef.current = setTimeout(() => {
        clearVoiceTimers();
        if (recognitionRef.current) {
          try { recognitionRef.current.stop(); } catch {}
        }
        setListening(false);
        const buffered = speechBufferRef.current.trim();
        speechBufferRef.current = '';
        if (buffered && handleTextOrVoiceSubmitRef.current) {
          handleTextOrVoiceSubmitRef.current(buffered);
        }
      }, VOICE_SILENCE_MS);
    };

    recognition.onresult = (event) => {
      if (speakingRef.current) return;
      const transcript = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join(' ')
        .trim();
      speechBufferRef.current = transcript;
      setInputValue(transcript);
      resetSilenceDeadline();
    };

    recognition.onerror = (evt) => {
      clearVoiceTimers();
      setListening(false);
      if (evt && ['not-allowed', 'service-not-allowed', 'audio-capture'].includes(evt.error)) {
        setHandsFreeActive(false);
      }
    };

    recognition.onend = () => {
      clearVoiceTimers();
      setListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
      setHandsFreeActive(true);
      resetSilenceDeadline();
    } catch {
      setHandsFreeActive(false);
    }
  }, [stopActiveVoice, clearVoiceTimers]);

  useEffect(() => {
    startListeningRef.current = startContinuousListening;
  }, [startContinuousListening]);

  useEffect(() => {
    handleTextOrVoiceSubmitRef.current = handleTextOrVoiceSubmit;
  });

  const toggleListening = () => {
    if (listening && recognitionRef.current) {
      clearVoiceTimers();
      try { recognitionRef.current.stop(); } catch {}
      setListening(false);
      setHandsFreeActive(false);
      const pending = speechBufferRef.current.trim();
      speechBufferRef.current = '';
      if (pending) handleTextOrVoiceSubmit(pending);
      return;
    }
    startContinuousListening(false);
  };

  const openCurvedCamera = (targetMode = 'issue') => {
    setCameraTarget(targetMode);
    setCameraOpen(true);
  };

  const handleCameraCaptured = async (dataUrl) => {
    setCameraOpen(false);
    if (cameraTarget === 'issue') {
      setImagePreview(dataUrl);
      toast.success('Photo captured! Analyzing issue frame...');
      const promptDesc = inputValue.trim() || (chatHistory.find((c) => c.sender === 'user')?.text) || 'Captured live hardware photo for inspection';
      await runDiagnosis(promptDesc, dataUrl);
      return;
    }

    // DIY step live photo verification inside unified voice chat
    setImagePreview(dataUrl);
    const stepsList = (diagnosis && diagnosis.guide && diagnosis.guide.steps) || [];
    const cur = stepsList[activeStepIdx];
    if (!cur) return;
    setVerifyingStep(true);
    try {
      const res = await Axios.post(`${API_BASE_URL}/api/ai/verify-step`, {
        sessionId,
        stepNo: cur.stepNumber || activeStepIdx + 1,
        stepInstruction: cur.text,
        imageBase64: dataUrl,
        language,
      });
      setDiyCoachText(res.data.aiReply);
      setDiagnosis((prev) => ({
        ...(prev || {}),
        visualAnnotations: Array.isArray(res.data.visualAnnotations)
          ? res.data.visualAnnotations
          : prev?.visualAnnotations || [],
        requestPhotoUpload: Boolean(res.data.requestPhotoUpload),
      }));
      setChatHistory((prev) => [...prev, { sender: 'user', text: `[Step ${activeStepIdx + 1} Camera Photo]` }, { sender: 'ai', text: res.data.aiReply }]);
      if (res.data.diyAttemptSummary) setDiyAttemptSummary(res.data.diyAttemptSummary);
      speakText(res.data.ttsText || res.data.aiReply, language);
    } catch {
      toast.error('Could not check step photo.');
    } finally {
      setVerifyingStep(false);
    }
  };

  const handleConfirmStepDone = async () => {
    const stepsList = (diagnosis && diagnosis.guide && diagnosis.guide.steps) || [];
    const cur = stepsList[activeStepIdx];
    if (cur) {
      try {
        const res = await Axios.post(`${API_BASE_URL}/api/ai/verify-step`, {
          sessionId,
          stepNo: cur.stepNumber || activeStepIdx + 1,
          stepInstruction: cur.text,
          manualConfirm: true,
          language,
        });
        if (res.data.diyAttemptSummary) setDiyAttemptSummary(res.data.diyAttemptSummary);
      } catch {
        // Non-blocking
      }
    }
    await handleDiyConversationalInput('Yes, I completed this step. Move naturally to the next step or check if solved.');
  };

  const handleDiyNoNeedHelp = async () => {
    await handleDiyConversationalInput('No, stuck on this step');
  };

  const handleEscalateFromDiy = async () => {
    const stepsList = (diagnosis && diagnosis.guide && diagnosis.guide.steps) || [];
    const cur = stepsList[activeStepIdx];
    if (cur) {
      try {
        const res = await Axios.post(`${API_BASE_URL}/api/ai/verify-step`, {
          sessionId,
          stepNo: cur.stepNumber || activeStepIdx + 1,
          stepInstruction: cur.text,
          escalate: true,
          userNote: `Escalated at Step ${activeStepIdx + 1}`,
          language,
        });
        if (res.data.diyAttemptSummary) setDiyAttemptSummary(res.data.diyAttemptSummary);
      } catch {
        // Fallback note
      }
    }
    handleChooseFixer();
  };

  const handlePostReverseBid = async (e) => {
    e.preventDefault();
    const numericBudget = Number(budget);
    if (!Number.isFinite(numericBudget) || numericBudget < 60) {
      toast.error('Minimum fair-wage cooperative floor is ₹60.');
      return;
    }
    setPostingBid(true);
    try {
      const res = await Axios.post(`${API_BASE_URL}/api/bids`, {
        u_username: storedUser,
        title: (diagnosis && diagnosis.issueTitle) || 'Home Service Request',
        category: (diagnosis && diagnosis.category) || 'Plumber',
        serviceDomain: (diagnosis && diagnosis.domain) || 'plumbing',
        description: (diagnosis && diagnosis.summaryForFixer) || 'Service requested',
        aiSummary: (diagnosis && diagnosis.summaryForFixer) || 'Customer requested service',
        diyAttemptSummary: diyAttemptSummary || '',
        imageDataUrl: imagePreview,
        visualAnnotations: (diagnosis && diagnosis.visualAnnotations) || [],
        safetyLevel: (diagnosis && diagnosis.riskLevel) || 'caution',
        customerBudget: numericBudget,
        preferredDate,
        preferredSlot,
      });
      toast.success(
        `Posted privately to ${res.data?.matchedSpecialistsCount || 'matching'} verified ${diagnosis?.category || ''} specialist(s)! Your phone & address stay locked until acceptance.`
      );
      await fetchMyBids();
      setStage('bids');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not post reverse-bid.');
    } finally {
      setPostingBid(false);
    }
  };

  const handleSelectOffer = async (bidId, offerId) => {
    try {
      await Axios.post(`${API_BASE_URL}/api/bids/${bidId}/select`, { offerId });
      toast.success('Fixer accepted! Share your exact home address below to drop location.');
      await fetchMyBids();
    } catch {
      toast.error('Could not confirm fixer bid.');
    }
  };

  const handleDetectGpsAddress = (bidId) => {
    if (!navigator.geolocation) {
      toast.info('Browser GPS unavailable. Type your street address below.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setAddressGpsDrafts((p) => ({ ...p, [bidId]: { lat, lng } }));
        if (!(addressDrafts[bidId] || '').trim()) {
          setAddressDrafts((p) => ({
            ...p,
            [bidId]: `Pinned GPS Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
          }));
        }
        toast.success('GPS location captured! Click Share Address to send.');
      },
      () => toast.error('Location permission denied in browser.')
    );
  };

  const handleShareAddress = async (bidId) => {
    const addr = (addressDrafts[bidId] || '').trim();
    if (!addr) {
      toast.error('Please enter your street address / flat number first.');
      return;
    }
    const coords = addressGpsDrafts[bidId] || {};
    try {
      await Axios.post(`${API_BASE_URL}/api/bids/${bidId}/address`, {
        address: addr,
        landmark: (landmarkDrafts[bidId] || '').trim(),
        latitude: coords.lat ?? null,
        longitude: coords.lng ?? null,
      });
      toast.success('Address and location shared securely with your assigned fixer!');
      await fetchMyBids();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not share address.');
    }
  };

  const copy = UI_COPY[language];
  const guide = diagnosis && diagnosis.guide;
  const steps = (guide && guide.steps) || [];
  const currentStep = steps[activeStepIdx];

  const renderChatRail = () => {
    if (chatHistory.length === 0) return null;
    const recentPair = chatHistory.slice(-2);
    return (
      <Box className="ks-bg-chat-rail">
        {recentPair.map((msg, i) => (
          <Box
            key={`${msg.sender}-${chatHistory.length - recentPair.length + i}`}
            className={`ks-bg-chat-bubble ${msg.sender === 'ai' ? 'ai' : ''}`}
          >
            <strong>{msg.sender === 'user' ? 'You: ' : 'KaamSetu: '}</strong>
            {msg.text}
          </Box>
        ))}
      </Box>
    );
  };

  return (
    <Box className="kaamsetu-page">
      <ToastContainer />

      {/* SLIDING WHITE & BLUE HALF-SIDEBAR (Adapting login.css smooth transition) */}
      <aside className={`ks-half-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <Box sx={{ position: 'relative', zIndex: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 4 }}>
            <img
              src={logoImg}
              alt="KaamSetu"
              style={{ height: 30, cursor: 'pointer' }}
              onClick={() => navigate('/')}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <button type="button" className="ks-nav-link" onClick={() => navigate('/')}>
              <HomeIcon fontSize="small" /> Home
            </button>
            <button
              type="button"
              className={`ks-nav-link ${['describe', 'clarify', 'choice', 'diy', 'dispatch'].includes(stage) ? 'active' : ''}`}
              onClick={() => startFreshIssueFlow(language, false)}
            >
              <AutoAwesomeIcon fontSize="small" /> AI Assistant
            </button>
            <button type="button" className="ks-nav-link" onClick={() => navigate('/CompGuide')}>
              <MenuBookIcon fontSize="small" /> Guide
            </button>
            <button
              type="button"
              className={`ks-nav-link ${stage === 'bids' ? 'active' : ''}`}
              onClick={() => setStage('bids')}
            >
              <EventNoteIcon fontSize="small" /> Appointments ({myBids.length})
            </button>
          </Box>
        </Box>

        <Box className="ks-profile-footer" sx={{ position: 'relative', zIndex: 2 }}>
          <button
            type="button"
            className="ks-nav-link"
            onClick={() => navigate('/Userdashboard')}
          >
            <AccountCircleIcon sx={{ color: '#0F1B4C' }} />
            <Box sx={{ overflow: 'hidden' }}>
              <Typography variant="body2" fontWeight={700} color="#0F1B4C" noWrap>
                {storedUser}
              </Typography>
              <Typography variant="caption" color="#5A6473" display="block">
                Profile Account
              </Typography>
            </Box>
          </button>
        </Box>
      </aside>

      {/* MAIN LIGHT-BLUE STAGE */}
      <main className="ks-main-stage">
        {/* Subtle top-right voice toggle + mobile sidebar button */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, position: 'relative', zIndex: 5 }}>
          <Box>
            {stage !== 'language' && (
              <button
                type="button"
                className="ks-pill-choice"
                style={{ padding: '6px 14px', fontSize: 13 }}
                onClick={() => setSidebarOpen((s) => !s)}
              >
                <MenuIcon fontSize="small" /> Menu
              </button>
            )}
          </Box>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            {stage !== 'language' && (
              <button
                type="button"
                className="ks-pill-choice"
                style={{ padding: '6px 14px', fontSize: 12 }}
                onClick={() => {
                  setSidebarOpen(false);
                  setStage('language');
                }}
              >
                Language: {copy.voicePromptLang}
              </button>
            )}
            <button
              type="button"
              className="ks-pill-choice"
              style={{ padding: '6px 14px', fontSize: 12 }}
              onClick={() => setVoicePersona((p) => (p === 'female' ? 'male' : 'female'))}
              title="Switch KaamSetu voice character"
            >
              Tone: {voicePersona === 'female' ? 'Setu (Warm)' : 'Aarav (Calm)'}
            </button>
            {stage !== 'language' && checklistItems.length > 0 && ['choice', 'diy'].includes(stage) && (
              <button
                type="button"
                className="ks-pill-choice"
                style={{ padding: '6px 14px', fontSize: 12 }}
                onClick={() => setChecklistOpen((o) => !o)}
              >
                <ChecklistIcon fontSize="small" />
                Tools &amp; Checklist ({checklistItems.filter((c) => c.done).length}/{checklistItems.length})
              </button>
            )}
            {handsFreeActive && (
              <button
                type="button"
                className="ks-pill-choice active"
                style={{ padding: '6px 14px', fontSize: 12 }}
                onClick={() => {
                  setHandsFreeActive(false);
                  if (listening && recognitionRef.current) {
                    try { recognitionRef.current.stop(); } catch {}
                  }
                }}
                title="Hands-free continuous voice loop is active"
              >
                Live Voice On
              </button>
            )}
            <button
              type="button"
              className="ks-pill-choice"
              style={{ padding: '6px 14px', fontSize: 12 }}
              onClick={() => {
                stopActiveVoice();
                setVoiceReplyEnabled((v) => !v);
              }}
            >
              {voiceReplyEnabled ? <VolumeUpIcon fontSize="small" /> : <VolumeOffIcon fontSize="small" />}
              {voiceReplyEnabled ? 'Voice On' : 'Muted'}
            </button>
          </Box>
        </Box>

        {/* STAGE 1: PURE BLUE MULTILINGUAL VOICE WELCOME */}
        {stage === 'language' && (
          <Box className="ks-center-canvas">
            <Box className="ks-trilingual-stack">
              <Typography className="ks-lang-line line-1">
                Please describe your issue. Which language are you comfortable with?
              </Typography>
              <Typography className="ks-lang-line line-2">
                దయచేసి మీకు సౌకర్యంగా ఉన్న భాషను ఎంచుకోండి
              </Typography>
              <Typography className="ks-lang-line line-3">
                कृपया अपनी पसंदीदा भाषा चुनें
              </Typography>
            </Box>

            {/* 3 Blue Animated Voice Agent Dots */}
            <Box
              className={`ks-voice-dots ${listening ? 'listening' : speaking ? 'speaking' : ''}`}
              onClick={() => speakText('', 'trilingual')}
              title="Tap to hear KaamSetu Neural Voice"
            >
              <span className="ks-dot" />
              <span className="ks-dot" />
              <span className="ks-dot" />
            </Box>

            {needsAudioUnlock && (
              <Typography
                variant="caption"
                sx={{ mb: 1, color: '#0689FF', fontWeight: 600, cursor: 'pointer' }}
                onClick={() => speakText('', 'trilingual')}
              >
                Tap the 3 blue dots to hear KaamSetu speak
              </Typography>
            )}

            <Typography variant="caption" color="#4F5361" sx={{ mb: 2 }}>
              8 Languages supported • English • తెలుగు • हिन्दी • मराठी • ಕನ್ನಡ • தமிழ் • ਪੰਜਾਬੀ • മലയാളം
            </Typography>

            <Box className="ks-lang-grid">
              {Object.entries(UI_COPY).map(([key, item]) => (
                <button key={key} type="button" className="ks-pill-choice" onClick={() => handleSelectLanguage(key)}>
                  {item.pillLabel}
                </button>
              ))}
            </Box>

            <form
              className="ks-oval-chat"
              onSubmit={(e) => {
                e.preventDefault();
                handleTextOrVoiceSubmit();
              }}
            >
              <input
                type="text"
                placeholder="Type or say language (English, Hindi, Telugu, Marathi...)"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
              />
              <button
                type="button"
                className={`ks-oval-icon-btn ${listening ? 'solid' : ''}`}
                onClick={toggleListening}
                title="Live Talk (5s pause auto-submit)"
              >
                {listening ? <MicOffIcon fontSize="small" /> : <MicIcon fontSize="small" />}
              </button>
              <button type="submit" className="ks-oval-icon-btn solid" title="Continue">
                <SendIcon fontSize="small" />
              </button>
            </form>
          </Box>
        )}

        {/* STAGE 2 & STAGE 2B (MULTI-TURN CLARIFY): MINIMAL LIGHT BLUE PROMPT */}
        {(stage === 'describe' || stage === 'clarify') && (
          <Box className="ks-center-canvas">
            <Box className="ks-trilingual-stack" sx={{ mb: 2, maxWidth: 820 }}>
              <Typography className="ks-lang-line line-1">
                {stage === 'clarify' && diagnosis ? diagnosis.aiReply : copy.askProblemLine1}
              </Typography>
              <Typography className="ks-lang-line line-2" sx={{ fontSize: '1.05rem !important', fontWeight: '500 !important', color: '#4F5361 !important' }}>
                {stage === 'clarify' && diagnosis?.detectedDevice
                  ? `${diagnosis.detectedDevice} • ${copy.askProblemLine2}`
                  : copy.askProblemLine2}
              </Typography>
            </Box>

            <Box
              className={`ks-voice-dots ${listening ? 'listening' : speaking ? 'speaking' : ''}`}
              onClick={() =>
                speakText(
                  stage === 'clarify' && diagnosis ? (diagnosis.ttsText || diagnosis.aiReply) : (copy.ttsPrompt || copy.speakPrompt),
                  language
                )
              }
              title="Tap to hear KaamSetu voice"
            >
              <span className="ks-dot" />
              <span className="ks-dot" />
              <span className="ks-dot" />
            </Box>

            {listening && silenceSecondsLeft !== null && (
              <Typography variant="caption" sx={{ mb: 1, color: '#0689FF', fontWeight: 700 }}>
                Listening naturally... auto-sending in {silenceSecondsLeft}s of silence (or tap Send)
              </Typography>
            )}

            <form
              className="ks-oval-chat"
              onSubmit={(e) => {
                e.preventDefault();
                handleTextOrVoiceSubmit();
              }}
            >
              <input
                type="text"
                placeholder={copy.placeholder}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
              />
              <button
                type="button"
                className="ks-oval-icon-btn"
                onClick={() => openCurvedCamera('issue')}
                title="Open Live Curved Camera"
              >
                <PhotoCameraIcon fontSize="small" />
              </button>
              <button
                type="button"
                className={`ks-oval-icon-btn ${listening ? 'solid' : ''}`}
                onClick={toggleListening}
                title="Hands-Free Talk (5s pause)"
              >
                {listening ? <MicOffIcon fontSize="small" /> : <MicIcon fontSize="small" />}
              </button>
              <button type="submit" className="ks-oval-icon-btn solid" disabled={loading} title="Send">
                {loading ? <CircularProgress size={16} color="inherit" /> : <SendIcon fontSize="small" />}
              </button>
            </form>

            {imagePreview && (
              <Box sx={{ mt: 2, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                <PhotoAnnotationOverlay
                  imageSrc={imagePreview}
                  annotations={diagnosis?.visualAnnotations}
                  onRetakeOrUpload={() => openCurvedCamera('issue')}
                  maxWidth={360}
                  compact
                />
                <button type="button" className="kaamsetu-chip" onClick={() => setImagePreview(null)}>
                  Remove Photo
                </button>
              </Box>
            )}

            {!imagePreview && diagnosis?.requestPhotoUpload && (
              <Box sx={{ mt: 1.5 }}>
                <button
                  type="button"
                  className="ks-pill-choice"
                  style={{ padding: '8px 18px', fontSize: 13 }}
                  onClick={() => openCurvedCamera('issue')}
                >
                  <PhotoCameraIcon fontSize="small" />
                  Upload / Capture Photo so AI Circles the Part
                </button>
              </Box>
            )}

            <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1, mt: 2.5 }}>
              {(stage === 'clarify' && diagnosis?.clarifyOptions?.length > 0
                ? diagnosis.clarifyOptions
                : SAMPLE_PROMPTS[language] || SAMPLE_PROMPTS.en
              ).map((sample) => (
                <button
                  key={sample}
                  type="button"
                  className="kaamsetu-chip"
                  onClick={() => runDiagnosis(sample)}
                >
                  {sample}
                </button>
              ))}
            </Box>

            {renderChatRail()}
          </Box>
        )}

        {/* STAGE 3: BIG BLUE CENTER CHOICE — TRY! DIY! vs APPOINT A FIXER */}
        {stage === 'choice' && diagnosis && (
          <Box className="ks-center-canvas">
            <Box className="ks-trilingual-stack" sx={{ maxWidth: 820 }}>
              <Typography
                sx={{
                  fontSize: { xs: '1.15rem', md: '1.45rem' },
                  fontWeight: 600,
                  color: '#17275F',
                  mb: 1,
                }}
              >
                {diagnosis.issueTitle} • {diagnosis.category}
              </Typography>
              <Typography
                sx={{
                  fontSize: { xs: '1.55rem', md: '2.15rem' },
                  fontWeight: 700,
                  color: '#0F1B4C',
                  lineHeight: 1.25,
                }}
              >
                {diagnosis.aiReply}
              </Typography>
            </Box>

            <Box
              className={`ks-voice-dots ${listening ? 'listening' : speaking ? 'speaking' : ''}`}
              onClick={() => speakText(diagnosis.ttsText || diagnosis.aiReply, language)}
              title="Tap to replay AI voice"
            >
              <span className="ks-dot" />
              <span className="ks-dot" />
              <span className="ks-dot" />
            </Box>

            {!diagnosis.canDiy && diagnosis.riskLevel === 'danger' && diagnosis.safetyReason && (
              <Alert severity="error" sx={{ mb: 2.5, maxWidth: 640, borderRadius: 3 }}>
                <strong>Safety-Risk Gate:</strong> {diagnosis.safetyReason}
              </Alert>
            )}

            {imagePreview && (
              <Box sx={{ mb: 2, width: '100%' }}>
                <PhotoAnnotationOverlay
                  imageSrc={imagePreview}
                  annotations={diagnosis?.visualAnnotations}
                  onRetakeOrUpload={() => openCurvedCamera('issue')}
                  maxWidth={400}
                  compact
                />
              </Box>
            )}

            {!imagePreview && diagnosis?.requestPhotoUpload && (
              <Box sx={{ mb: 2 }}>
                <button type="button" className="ks-pill-choice" onClick={() => openCurvedCamera('issue')}>
                  <PhotoCameraIcon fontSize="small" /> Upload / Capture Photo for AI Visual Highlight
                </button>
              </Box>
            )}

            <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 2, mb: 2 }}>
              {diagnosis.canDiy && (
                <button type="button" className="ks-pill-choice" onClick={handleChooseSelfFix}>
                  <BuildIcon fontSize="small" />
                  <span>
                    <strong>{copy.choiceSelfFix}</strong> · {copy.choiceSelfFixSub}
                  </span>
                </button>
              )}
              <button type="button" className="ks-pill-choice active" onClick={handleChooseFixer}>
                <GavelIcon fontSize="small" /> {copy.choiceFixer}
              </button>
            </Box>

            <form
              className="ks-oval-chat"
              onSubmit={(e) => {
                e.preventDefault();
                handleTextOrVoiceSubmit();
              }}
            >
              <input
                type="text"
                placeholder={diagnosis.canDiy ? "Say 'TRY DIY', 'Appoint a Fixer', or ask..." : "Say 'Appoint a Fixer' or add details..."}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
              />
              <button
                type="button"
                className="ks-oval-icon-btn"
                onClick={() => openCurvedCamera('issue')}
                title="Open Camera"
              >
                <PhotoCameraIcon fontSize="small" />
              </button>
              <button
                type="button"
                className={`ks-oval-icon-btn ${listening ? 'solid' : ''}`}
                onClick={toggleListening}
                title="Voice Command"
              >
                {listening ? <MicOffIcon fontSize="small" /> : <MicIcon fontSize="small" />}
              </button>
              <button type="submit" className="ks-oval-icon-btn solid" title="Send">
                <SendIcon fontSize="small" />
              </button>
            </form>

            {renderChatRail()}
          </Box>
        )}

        {/* STAGE 4A: SAME MINIMAL LIGHT-BLUE REAL-TIME AI VOICE COACHING */}
        {stage === 'diy' && diagnosis && (
          <Box className="ks-center-canvas">
            <Typography
              variant="caption"
              sx={{ color: '#0689FF', fontWeight: 700, letterSpacing: '0.04em', mb: 1 }}
            >
              {guide ? `${guide.title.toUpperCase()} (${activeStepIdx + 1}/${steps.length})` : diagnosis.issueTitle.toUpperCase()}
            </Typography>

            <Box className="ks-trilingual-stack" sx={{ maxWidth: 820, mb: 1.5 }}>
              <Typography
                sx={{
                  fontSize: { xs: '1.45rem', md: '2.05rem' },
                  fontWeight: 700,
                  color: '#0F1B4C',
                  lineHeight: 1.32,
                }}
              >
                {diyCoachText || currentStep?.text || diagnosis.aiReply}
              </Typography>
            </Box>

            <Box
              className={`ks-voice-dots ${listening ? 'listening' : speaking ? 'speaking' : ''}`}
              onClick={() => {
                if (speaking) {
                  stopActiveVoice();
                  toggleListening();
                } else {
                  speakText(diyCoachText || currentStep?.text || diagnosis.aiReply, language);
                }
              }}
              title="Tap to interrupt and speak, or replay AI voice"
            >
              <span className="ks-dot" />
              <span className="ks-dot" />
              <span className="ks-dot" />
            </Box>

            {listening && silenceSecondsLeft !== null && (
              <Typography variant="caption" sx={{ mb: 1, color: '#0689FF', fontWeight: 700 }}>
                Listening naturally... auto-sending in {silenceSecondsLeft}s (or tap Send)
              </Typography>
            )}

            {imagePreview && (
              <Box sx={{ mb: 2, width: '100%' }}>
                <PhotoAnnotationOverlay
                  imageSrc={imagePreview}
                  annotations={diagnosis?.visualAnnotations}
                  onRetakeOrUpload={() => openCurvedCamera('step')}
                  maxWidth={420}
                  compact
                />
              </Box>
            )}

            {!imagePreview && diagnosis?.requestPhotoUpload && (
              <Box sx={{ mb: 1.5 }}>
                <button type="button" className="ks-pill-choice" onClick={() => openCurvedCamera('step')}>
                  <PhotoCameraIcon fontSize="small" /> Show / Upload Device Photo so AI Circles the Part
                </button>
              </Box>
            )}

            {/* Dynamic Yes / No / Camera / Fixer Option Pills */}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1.25, mb: 1.5 }}>
              {!diyCompletedAll ? (
                <>
                  <button
                    type="button"
                    className="ks-pill-choice active"
                    onClick={handleConfirmStepDone}
                    disabled={loading}
                  >
                    <CheckCircleIcon fontSize="small" />
                    Yes, Done
                  </button>
                  <button
                    type="button"
                    className="ks-pill-choice"
                    onClick={handleDiyNoNeedHelp}
                    disabled={loading}
                  >
                    No / Need Help
                  </button>
                  <button
                    type="button"
                    className="ks-pill-choice"
                    onClick={() => openCurvedCamera('step')}
                    disabled={verifyingStep}
                  >
                    <PhotoCameraIcon fontSize="small" />
                    {verifyingStep ? 'Inspecting...' : 'Show Camera'}
                  </button>
                  <button
                    type="button"
                    className="ks-pill-choice"
                    onClick={handleEscalateFromDiy}
                  >
                    <GavelIcon fontSize="small" /> Appoint a Fixer
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="ks-pill-choice active"
                    onClick={() => {
                      toast.success('Awesome! Glad you solved it safely with KaamSetu.');
                      startFreshIssueFlow(language, false);
                    }}
                  >
                    <CheckCircleIcon fontSize="small" /> Yes, Problem Fixed!
                  </button>
                  <button
                    type="button"
                    className="ks-pill-choice"
                    onClick={handleEscalateFromDiy}
                  >
                    <GavelIcon fontSize="small" /> No, Still Need a Fixer
                  </button>
                </>
              )}
            </Box>

            {/* Same transparent oval voice/chat bar for freeform questions or saying "Yes" / "No" */}
            <form
              className="ks-oval-chat"
              onSubmit={(e) => {
                e.preventDefault();
                handleTextOrVoiceSubmit();
              }}
            >
              <input
                type="text"
                placeholder="Say 'Yes', 'No', or ask a question..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
              />
              <button
                type="button"
                className="ks-oval-icon-btn"
                onClick={() => openCurvedCamera('step')}
                title="Open Curved Camera"
              >
                <PhotoCameraIcon fontSize="small" />
              </button>
              <button
                type="button"
                className={`ks-oval-icon-btn ${listening ? 'solid' : ''}`}
                onClick={toggleListening}
                title="Live Talk (5s pause)"
              >
                {listening ? <MicOffIcon fontSize="small" /> : <MicIcon fontSize="small" />}
              </button>
              <button type="submit" className="ks-oval-icon-btn solid" disabled={loading} title="Send">
                {loading ? <CircularProgress size={16} color="inherit" /> : <SendIcon fontSize="small" />}
              </button>
            </form>

            {renderChatRail()}
          </Box>
        )}

        {/* STAGE 4B: MINIMAL BLUE-OUTLINE PRIVACY-SAFE DISPATCH (Matches Voice AI Aesthetic) */}
        {stage === 'dispatch' && diagnosis && (
          <Box className="ks-center-canvas">
            <Box
              component="form"
              onSubmit={handlePostReverseBid}
              className="ks-outline-panel"
              sx={{
                width: '100%',
                maxWidth: 620,
                p: { xs: 2.5, md: 3.8 },
                textAlign: 'left',
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
                <span className="kaamsetu-badge-certified">
                  <ShieldIcon sx={{ fontSize: 15 }} /> {diagnosis.category} Cooperative Dispatch
                </span>
                <button
                  type="button"
                  className="kaamsetu-chip"
                  onClick={() => setStage(diagnosis?.guide ? 'diy' : 'choice')}
                >
                  Back to Voice AI
                </button>
              </Box>

              <Typography
                sx={{
                  fontSize: { xs: '1.35rem', md: '1.7rem' },
                  fontWeight: 700,
                  color: '#0F1B4C',
                  lineHeight: 1.25,
                  mb: 1,
                }}
              >
                Set Your Fair Budget &amp; Appoint a Fixer
              </Typography>

              <Box className="ks-outline-subpanel" sx={{ p: 1.6, mb: 2, display: 'flex', alignItems: 'flex-start', gap: 1.2 }}>
                <LockIcon sx={{ fontSize: 18, color: '#0689FF', mt: 0.25, flexShrink: 0 }} />
                <Typography variant="body2" sx={{ color: '#0F1B4C', lineHeight: 1.45 }}>
                  <strong>Privacy-Safe Dispatch:</strong> Your mobile number and home address stay locked until you choose a fixer. Specialists see only this AI summary and proposed budget.
                </Typography>
              </Box>

              <Box className="ks-outline-subpanel" sx={{ p: 1.6, mb: 2, borderColor: 'rgba(6, 137, 255, 0.4)' }}>
                <Typography variant="caption" fontWeight={700} color="#0689FF" display="block" sx={{ mb: 0.4 }}>
                  AI Issue Summary for Fixers
                </Typography>
                <Typography variant="body2" sx={{ color: '#0F1B4C', lineHeight: 1.5 }}>
                  {diagnosis.summaryForFixer}
                </Typography>
              </Box>

              {diyAttemptSummary && (
                <Box className="ks-outline-subpanel" sx={{ p: 1.5, mb: 2, borderColor: '#0F1B4C' }}>
                  <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 0.3 }}>
                    DIY Steps Already Checked
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#17275F', display: 'block', lineHeight: 1.45 }}>
                    {diyAttemptSummary}
                  </Typography>
                </Box>
              )}

              {!diagnosis.canDiy && diagnosis.emergencySteps && diagnosis.emergencySteps.length > 0 && (
                <Box className="ks-outline-subpanel" sx={{ p: 1.5, mb: 2, borderColor: '#d32f2f', backgroundColor: 'rgba(211, 47, 47, 0.08)' }}>
                  <Typography variant="caption" fontWeight={700} color="#b71c1c" display="block">
                    Safety Precautions: {diagnosis.emergencySteps.join(' ')}
                  </Typography>
                </Box>
              )}

              <Grid container spacing={2} sx={{ mb: 2 }}>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 0.6 }}>
                    Your Budget (₹60 minimum floor)
                  </Typography>
                  <input
                    type="number"
                    min={60}
                    step={10}
                    className="ks-oval-input"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 0.6 }}>
                    Preferred Date
                  </Typography>
                  <input
                    type="date"
                    className="ks-oval-input"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                  />
                </Grid>
              </Grid>

              <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 0.8 }}>
                Preferred Time Slot
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2.8 }}>
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    className={`ks-pill-choice ${preferredSlot === slot ? 'active' : ''}`}
                    style={{ padding: '7px 18px', fontSize: 13 }}
                    onClick={() => setPreferredSlot(slot)}
                  >
                    {slot}
                  </button>
                ))}
              </Box>

              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                <button
                  type="submit"
                  className="ks-pill-choice active"
                  style={{ flex: 1 }}
                  disabled={postingBid}
                >
                  <GavelIcon fontSize="small" />
                  {postingBid ? 'Sending Request...' : `Appoint Fixer (₹${budget})`}
                </button>
                <button
                  type="button"
                  className="ks-pill-choice"
                  onClick={() => navigate('/ServiceProviderList')}
                >
                  Browse Fixers
                </button>
              </Box>
            </Box>
          </Box>
        )}

        {/* STAGE 5: LIVE APPOINTMENTS & REVERSE-BIDS IN BLUE-OUTLINE STYLE */}
        {stage === 'bids' && (
          <Container maxWidth="lg" sx={{ py: 2.5, pb: 6 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5, flexWrap: 'wrap', gap: 1.5 }}>
              <Box>
                <span className="kaamsetu-badge-certified" style={{ marginBottom: 6 }}>
                  <EventNoteIcon sx={{ fontSize: 14 }} /> Cooperative Booking Queue
                </span>
                <Typography variant="h5" fontWeight={700} color="#0F1B4C">
                  Your Appointments &amp; Live Fixer Offers
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="ks-pill-choice"
                  style={{ padding: '8px 18px', fontSize: 13 }}
                  onClick={() => navigate('/ServiceProviderList')}
                >
                  Browse Fixers
                </button>
                <button
                  type="button"
                  className="ks-pill-choice active"
                  style={{ padding: '8px 20px', fontSize: 13 }}
                  onClick={() => startFreshIssueFlow(language, false)}
                >
                  + New Issue
                </button>
              </Box>
            </Box>

            {myBids.length === 0 ? (
              <Box className="ks-outline-panel" sx={{ p: 4.5, textAlign: 'center', maxWidth: 580, mx: 'auto', mt: 3 }}>
                <Typography variant="h6" fontWeight={700} color="#0F1B4C" sx={{ mb: 1 }}>
                  No active appointments yet
                </Typography>
                <Typography variant="body2" color="#17275F" sx={{ mb: 2.5 }}>
                  Tell KaamSetu what needs fixing and appoint a nearby specialist with privacy-safe bidding.
                </Typography>
                <button type="button" className="ks-pill-choice active" onClick={() => startFreshIssueFlow(language, false)}>
                  Describe Issue with Voice AI
                </button>
              </Box>
            ) : (
              <Grid container spacing={2.5}>
                {myBids.map((job) => (
                  <Grid item xs={12} md={6} key={job.bidId}>
                    <Box className="ks-outline-panel" sx={{ p: 2.8, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.2, flexWrap: 'wrap', gap: 1 }}>
                          <span className="kaamsetu-badge-certified">
                            {job.bidId} · {job.status.toUpperCase()}
                          </span>
                          <Typography variant="subtitle1" fontWeight={700} color="#0F1B4C">
                            Budget: ₹{job.customerBudget}
                          </Typography>
                        </Box>

                        <Typography variant="h6" fontWeight={700} color="#0F1B4C">
                          {job.title}
                        </Typography>
                        <Typography variant="caption" color="#17275F" fontWeight={600} display="block" sx={{ mb: 1.2 }}>
                          {job.category} · {job.preferredDate} at {job.preferredSlot}
                        </Typography>

                        <Box className="ks-outline-subpanel" sx={{ p: 1.4, mb: 1.8 }}>
                          <Typography variant="body2" color="#0F1B4C">
                            {job.aiSummary}
                          </Typography>
                        </Box>

                        {(job.bids || []).length === 0 ? (
                          <Box className="ks-outline-subpanel" sx={{ p: 1.4, textAlign: 'center', borderStyle: 'dashed' }}>
                            <Typography variant="caption" fontWeight={600} color="#17275F">
                              Waiting for nearby verified fixers to respond...
                            </Typography>
                          </Box>
                        ) : (
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.2 }}>
                            {job.bids.map((offer) => (
                              <Box key={offer.offerId} className="ks-outline-subpanel" sx={{ p: 1.6 }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                    <strong style={{ color: '#0F1B4C' }}>{offer.fixerName}</strong>
                                    <span className="kaamsetu-badge-certified">{offer.tier}</span>
                                  </Box>
                                  <strong style={{ color: '#0F1B4C', fontSize: 16 }}>₹{offer.amount}</strong>
                                </Box>
                                <Typography variant="caption" color="#17275F" display="block" sx={{ mb: 1.2 }}>
                                  {offer.note}
                                </Typography>
                                {!['accepted', 'work_done', 'paid'].includes(job.status) && (
                                  <button
                                    type="button"
                                    className="ks-pill-choice active"
                                    style={{ padding: '6px 16px', fontSize: 12.5 }}
                                    onClick={() => handleSelectOffer(job.bidId, offer.offerId)}
                                  >
                                    Accept ₹{offer.amount} &amp; Confirm Slot
                                  </button>
                                )}
                              </Box>
                            ))}
                          </Box>
                        )}
                      </Box>

                      {['accepted', 'work_done', 'paid'].includes(job.status) && (
                        <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                          {job.status !== 'paid' && (!job.addressShared ? (
                            <Box className="ks-outline-subpanel" sx={{ p: 1.6, borderColor: '#0F1B4C' }}>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1 }}>
                                <Typography variant="caption" fontWeight={700} color="#0F1B4C">
                                  <LocationOnIcon sx={{ fontSize: 15, verticalAlign: 'text-bottom', mr: 0.4 }} />
                                  Fixer Accepted! Share Your Address &amp; GPS Location
                                </Typography>
                                <button
                                  type="button"
                                  className="kaamsetu-chip"
                                  style={{ fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                  onClick={() => handleDetectGpsAddress(job.bidId)}
                                >
                                  <MyLocationIcon sx={{ fontSize: 13 }} /> Use My GPS
                                </button>
                              </Box>
                              <input
                                type="text"
                                className="ks-oval-input"
                                placeholder="House / Flat No., Street, Area..."
                                style={{ marginBottom: 8 }}
                                value={addressDrafts[job.bidId] || ''}
                                onChange={(e) => setAddressDrafts((p) => ({ ...p, [job.bidId]: e.target.value }))}
                              />
                              <input
                                type="text"
                                className="ks-oval-input"
                                placeholder="Landmark (optional)"
                                style={{ marginBottom: 10 }}
                                value={landmarkDrafts[job.bidId] || ''}
                                onChange={(e) => setLandmarkDrafts((p) => ({ ...p, [job.bidId]: e.target.value }))}
                              />
                              <button
                                type="button"
                                className="ks-pill-choice"
                                style={{ width: '100%', padding: '8px 16px', fontSize: 13 }}
                                onClick={() => handleShareAddress(job.bidId)}
                              >
                                Share Location &amp; Contact with {job.assignedFixer}
                              </button>
                            </Box>
                          ) : (
                            <Box className="ks-outline-subpanel" sx={{ p: 1.4, borderColor: '#2e7d32' }}>
                              <Typography variant="caption" fontWeight={700} color="#1b5e20">
                                Location Shared: {job.customerAddress} · Contact unlocked for {job.assignedFixer}
                              </Typography>
                            </Box>
                          ))}

                          <BidChatPanel
                            bid={job}
                            role="customer"
                            currentUsername={storedUser}
                            currentName={storedUser}
                          />

                          {job.status === 'work_done' && (
                            <Alert severity="info" sx={{ borderRadius: 2, border: '1px solid #0689FF' }}>
                              <strong>{job.assignedFixer} marked work complete!</strong> Scan the UPI QR code below to pay ₹{job.finalAmount || job.customerBudget}.
                            </Alert>
                          )}

                          {['accepted', 'work_done'].includes(job.status) && (
                            <button
                              type="button"
                              className="ks-pill-choice active"
                              style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                              onClick={() => setPayModalBid(job)}
                            >
                              <QrCode2Icon fontSize="small" />
                              {job.status === 'work_done'
                                ? `Work Done · Scan UPI QR & Pay ₹${job.finalAmount || job.customerBudget}`
                                : `Scan UPI QR / Pay ₹${job.finalAmount || job.customerBudget} via Razorpay`}
                            </button>
                          )}
                        </Box>
                      )}
                      {job.status === 'paid' && (
                        <Box className="ks-outline-subpanel" sx={{ mt: 1.5, p: 1.4, borderColor: '#2e7d32' }}>
                          <Typography variant="caption" fontWeight={700} color="#1b5e20">
                            Settled via UPI QR / Razorpay (₹{job.finalAmount}). 92% to Fixer · 3% to Warranty Pool.
                          </Typography>
                        </Box>
                      )}
                    </Box>
                  </Grid>
                ))}
              </Grid>
            )}
          </Container>
        )}
      </main>

      {/* Secondary Collapsible Tools & Checklist Drawer (Top-right on Choice & DIY so center voice chat stays pure #E6F0FF) */}
      {checklistItems.length > 0 && ['choice', 'diy'].includes(stage) && checklistOpen && (
        <Box className="ks-checklist-corner" style={{ top: 68, bottom: 'auto', right: 20 }}>
          <Box className="ks-checklist-drawer">
            <Typography variant="caption" fontWeight={700} color="#0F1B4C" display="block" sx={{ mb: 1 }}>
              Optional Tools &amp; Checklist
            </Typography>
            {checklistItems.map((item, idx) => (
              <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                <Checkbox
                  size="small"
                  checked={Boolean(item.done)}
                  onChange={(e) =>
                    setChecklistItems((prev) =>
                      prev.map((c, ci) => (ci === idx ? { ...c, done: e.target.checked } : c))
                    )
                  }
                  sx={{ p: 0.4, color: '#0F1B4C', '&.Mui-checked': { color: '#0F1B4C' } }}
                />
                <Typography variant="caption" color="#333" sx={{ textDecoration: item.done ? 'line-through' : 'none' }}>
                  {item.label}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      <CurvedCameraModal
        open={cameraOpen}
        title={cameraTarget === 'step' ? `Verify DIY Step ${activeStepIdx + 1}` : 'Point Camera at Hardware / Problem'}
        onCapture={handleCameraCaptured}
        onClose={() => setCameraOpen(false)}
      />

      <RazorpayCheckoutModal
        open={Boolean(payModalBid)}
        bid={payModalBid}
        onClose={() => setPayModalBid(null)}
        onPaymentSuccess={() => {
          toast.success('Payment settled via Razorpay! Fixer paid 92% and Warranty Pool credited 3%.');
          fetchMyBids();
        }}
      />
    </Box>
  );
};

export default AssistantWorkspace;

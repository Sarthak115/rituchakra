// Which Sarvam Bulbul voice speaks for each character, per language. Changing a voice here does not
// re-record anything by itself: run `npx tsx scripts/voice-sarvam.ts record en --force` for that.
// To compare other voices, see `npx tsx scripts/voice-sarvam.ts audition`.
export interface SarvamVoice { speaker: string; model: 'bulbul:v4-flash' | 'bulbul:v3'; pace?: number; pitch?: number; loudness?: number; temperature?: number; label?: string; }

type Cast = Record<'dadi' | 'aara' | 'aarav', SarvamVoice>;
// Chosen by ear on 1 Dec 2026 from the auditions. The same voices speak every language, so each
// character sounds like themselves whichever language the visitor picks.
const cast: Cast = {
  dadi: { speaker: 'kavitha', model: 'bulbul:v3', pace: 0.82, pitch: -0.25 },
  aara: { speaker: 'ritu_hi_kids', model: 'bulbul:v4-flash' },
  aarav: { speaker: 'ojas_en_social', model: 'bulbul:v4-flash' },
};
export const sarvamVoices: Record<'en' | 'hi' | 'or', Cast> = { en: cast, hi: cast, or: cast };

// The same cast heard in Hindi and Odia before recording them, with a Hindi-built boy's voice as a fallback for Aarav.
export const languageAuditions: Record<'dadi' | 'aara' | 'aarav', SarvamVoice[]> = {
  dadi: [{ ...cast.dadi, label: 'kavitha' }],
  aara: [{ ...cast.aara, label: 'ritu' }],
  aarav: [{ ...cast.aarav, label: 'ojas' }, { speaker: 'kunal_hi_kids', model: 'bulbul:v4-flash', label: 'kunal' }],
};

// Voices to compare in an audition, per character. Round 1 was heard on 30 Nov; round 2 looks for an
// older-sounding Dadi (lower pitch, slower pace, the v3 voices) and more boys for Aarav.
const v4 = (speaker: string, extra: Partial<SarvamVoice> = {}): SarvamVoice => ({ speaker, model: 'bulbul:v4-flash', ...extra });
const v3 = (speaker: string, extra: Partial<SarvamVoice> = {}): SarvamVoice => ({ speaker, model: 'bulbul:v3', label: `${speaker}-v3`, ...extra });
const older = { pace: 0.82, pitch: -0.25 };
export const auditionCandidates: Record<'dadi' | 'aara' | 'aarav', SarvamVoice[]> = {
  dadi: [
    ...['chandrika_en_stories', 'roopa_en_conversational', 'zarina_en_conversation', 'shabana_en_edtech', 'aparna_en_companion', 'shalini_en_companion', 'neha_en_latenight', 'simran_en_narration']
      .map(speaker => v4(speaker, { ...older, label: `${speaker}-older` })),
    ...['roopa', 'kavitha', 'rupali', 'priya'].map(speaker => v3(speaker, { ...older, label: `${speaker}-v3-older` })),
  ],
  aara: ['nupur_en_kids', 'chhavi_hi_kids', 'ritu_hi_kids', 'ishita_en_stories'].map(speaker => v4(speaker)),
  aarav: [
    v4('kunal_hi_kids', { pitch: 0.1, label: 'kunal_hi_kids-younger' }),
    ...['dev_en_conversational', 'kalpit_en_edtech', 'rohan_en_recovery', 'nachiket_en_ads', 'shubh_en_narration_gentle', 'sarang_en_narration', 'ashwin_en_sports'].map(speaker => v4(speaker)),
    ...['aayan', 'advait', 'soham', 'rehan', 'kabir', 'tarun'].map(speaker => v3(speaker)),
  ],
};

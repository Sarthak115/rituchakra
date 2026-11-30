import type { CharacterId, Expression } from './story/types';
import type { Language } from '@/data/translations';
import { voiceFiles } from '@/data/voice/manifest';

// One recorded file per speaker and exact line text, shared by every story and companion version that
// uses the line. The text is part of the name, so editing a line silences it until it is re-recorded.
export function voiceFile(speaker: CharacterId, text: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return `${speaker}-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

const available = Object.fromEntries(Object.entries(voiceFiles).map(([language, files]) => [language, new Set(files)])) as Record<Language, Set<string>>;

// The URL of a recorded line, or null when that line has no recording in this language yet.
export function voiceUrl(language: Language, speaker: CharacterId, text: string) {
  const file = voiceFile(speaker, text);
  return available[language]?.has(file) ? `/audio/${language}/${file}.mp3` : null;
}

// The delivery cue sent with each line when it is recorded; neutral lines get none.
const cues: Partial<Record<Expression, string>> = {
  worried: 'worried', concerned: 'worried', embarrassed: 'embarrassed', confused: 'unsure',
  curious: 'curious', thinking: 'thoughtful', surprised: 'surprised',
  happy: 'happy', reassuring: 'reassuring', relieved: 'relieved',
};
export const voiceCue = (expression: Expression) => cues[expression] ?? '';

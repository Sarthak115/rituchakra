// Every line the voice-over has to cover, exactly as the app shows it. Shared by scripts/voice.ts and the tests.
import { dadiKiRasoi } from '@/data/stories/dadiKiRasoi';
import { theStain } from '@/data/stories/theStain';
import { chooseWhatFits } from '@/data/stories/chooseWhatFits';
import { theJoke } from '@/data/stories/theJoke';
import { theLongJourney } from '@/data/stories/theLongJourney';
import { localizeStory, type Language } from '@/data/translations';
import { storyForCompanion } from './story/engine';
import type { CharacterId, Story } from './story/types';
import { voiceCue, voiceFile } from './voice';

export const stories: Story[] = [dadiKiRasoi, theStain, chooseWhatFits, theJoke, theLongJourney];
export const speakerOrder: CharacterId[] = ['dadi', 'aara', 'aarav'];
export interface VoiceLine { file: string; speaker: CharacterId; text: string; cue: string; stories: string[]; lines: string[]; }

// Every distinct spoken line, exactly as the app shows it in that language, for both companions.
export function voiceLines(language: Language) {
  const byFile = new Map<string, VoiceLine>();
  for (const story of stories) for (const companion of ['aara', 'aarav'] as const) {
    const played = localizeStory(storyForCompanion(story, companion), language);
    for (const scene of Object.values(played.scenes)) for (const line of scene.dialogue) {
      const speaker = line.speaker === 'companion' ? companion : line.speaker;
      const file = voiceFile(speaker, line.text);
      const entry = byFile.get(file) ?? { file, speaker, text: line.text, cue: voiceCue(line.expression), stories: [], lines: [] };
      if (!entry.stories.includes(story.id)) entry.stories.push(story.id);
      if (!entry.lines.includes(line.id)) entry.lines.push(line.id);
      byFile.set(file, entry);
    }
  }
  return [...byFile.values()].sort((a, b) => speakerOrder.indexOf(a.speaker) - speakerOrder.indexOf(b.speaker) || stories.findIndex(s => s.id === a.stories[0]) - stories.findIndex(s => s.id === b.stories[0]));
}


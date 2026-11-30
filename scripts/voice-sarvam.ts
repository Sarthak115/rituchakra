// Records the voice-over with Sarvam's Bulbul text-to-speech, one request per line.
// Needs SARVAM_API_KEY in the environment or in .env.local (never committed).
//   audition [speaker] [--lang hi] one sample per candidate voice into voice-audition/, to compare by ear;
//                                  in Hindi or Odia it is the chosen cast saying the same story line
//   record [language] [options]    every line still missing into public/audio/<language>/, then the manifest
//     --speaker dadi|aara|aarav    only that character    --limit N   at most N lines
//     --force                      re-record lines that already have a file
//     --dry                        show what would be recorded and the cost, without calling the API
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { auditionCandidates, languageAuditions, sarvamVoices, type SarvamVoice } from '../data/voice/voices';
import { voiceLines } from '../lib/voiceScript';

const rupeesPer1000 = { 'bulbul:v4-flash': 2, 'bulbul:v3': 3 };
// Sarvam calls Odia od-IN; the app calls it or.
const languageCodes = { en: 'en-IN', hi: 'hi-IN', or: 'od-IN' } as const;

function apiKey() {
  if (process.env.SARVAM_API_KEY) return process.env.SARVAM_API_KEY.trim();
  if (existsSync('.env.local')) {
    const line = readFileSync('.env.local', 'utf8').split(/\r?\n/).find(entry => entry.startsWith('SARVAM_API_KEY='));
    if (line) return line.slice('SARVAM_API_KEY='.length).trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('No SARVAM_API_KEY. Add a line SARVAM_API_KEY=... to .env.local in the project folder.');
}

async function speak(text: string, voice: SarvamVoice, language: keyof typeof languageCodes) {
  const response = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: { 'api-subscription-key': apiKey(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text, language_code: languageCodes[language], model: voice.model, speaker: voice.speaker,
      pace: voice.pace, pitch: voice.pitch, loudness: voice.loudness, temperature: voice.temperature,
      output_audio_codec: 'mp3', speech_sample_rate: 24000,
    }),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Sarvam ${response.status} for ${voice.speaker}: ${body.slice(0, 300)}`);
  const audio = (JSON.parse(body) as { audios?: string[] }).audios?.[0];
  if (!audio) throw new Error(`Sarvam returned no audio for ${voice.speaker}`);
  return Buffer.from(audio, 'base64');
}

const cost = (characters: number, model: SarvamVoice['model']) => `₹${(characters / 1000 * rupeesPer1000[model]).toFixed(2)}`;
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const option = (name: string) => { const at = args.indexOf(`--${name}`); return at >= 0 ? args[at + 1] : undefined; };

// Two lines per character that carry the most feeling, so voices are compared on real story moments.
const samples = {
  dadi: 'That’s a good question, dear. I never asked about the reason. In our time, nobody explained this to us.',
  aara: 'Oh no… I think I have a stain. What if someone notices? I feel embarrassed.',
  aarav: 'Aara looks worried. Aara, would you like me to find a teacher, or wait here with you?',
};

async function main() {
  const [command = 'record'] = args;
  if (!flag('dry')) apiKey(); // fail once, up front, instead of once per line
  if (command === 'audition') {
    const who = (args[1] && !args[1].startsWith('--') ? [args[1]] : Object.keys(samples)) as (keyof typeof samples)[];
    const language = (option('lang') ?? 'en') as keyof typeof languageCodes;
    // Outside English, the sample is the translation of the same story line.
    const english = voiceLines('en'), translated = voiceLines(language);
    const sample = (speaker: keyof typeof samples) => {
      if (language === 'en') return samples[speaker];
      const source = english.find(line => line.speaker === speaker && samples[speaker].startsWith(line.text.slice(0, 20)))!; // the line the English sample opens with
      return translated.find(line => line.speaker === speaker && line.stories.some(story => source.stories.includes(story)) && line.lines.some(id => source.lines.includes(id)))!.text;
    };
    mkdirSync('voice-audition', { recursive: true });
    let characters = 0;
    for (const speaker of who) for (const voice of language === 'en' ? auditionCandidates[speaker] : languageAuditions[speaker]) {
      const file = `voice-audition/${language === 'en' ? '' : `${language}-`}${speaker}-${voice.label ?? voice.speaker}.mp3`;
      if (existsSync(file)) continue; // already heard; never pay twice for the same sample
      const text = sample(speaker);
      try { writeFileSync(file, await speak(text, voice, language)); characters += text.length; console.log(`✔ ${file}`); }
      catch (error) { console.log(`✘ ${voice.speaker}: ${(error as Error).message}`); }
    }
    console.log(`${characters} characters ≈ ${cost(characters, 'bulbul:v4-flash')}`);
  } else if (command === 'record') {
    const language = (args[1] && !args[1].startsWith('--') ? args[1] : 'en') as keyof typeof languageCodes;
    const only = option('speaker'), limit = Number(option('limit') ?? Infinity);
    const folder = `public/audio/${language}`;
    const todo = voiceLines(language)
      .filter(line => !only || line.speaker === only)
      .filter(line => flag('force') || !existsSync(`${folder}/${line.file}.mp3`))
      .slice(0, limit);
    const characters = todo.reduce((sum, line) => sum + line.text.length, 0);
    const rupees = todo.reduce((sum, line) => sum + line.text.length / 1000 * rupeesPer1000[sarvamVoices[language][line.speaker].model], 0);
    console.log(`${todo.length} lines, ${characters} characters ≈ ₹${rupees.toFixed(2)}`);
    if (flag('dry') || !todo.length) return;
    mkdirSync(folder, { recursive: true });
    let done = 0, failed = 0;
    for (const line of todo) {
      try { writeFileSync(`${folder}/${line.file}.mp3`, await speak(line.text, sarvamVoices[language][line.speaker], language)); done++; process.stdout.write('.'); }
      catch (error) { failed++; console.log(`\n✘ ${line.file} "${line.text}": ${(error as Error).message}`); if (failed >= 3 && !done) break; }
    }
    console.log(`\n${done} recorded, ${failed} failed`);
    execSync('npx tsx scripts/voice.ts manifest', { stdio: 'inherit' });
  } else {
    console.error(`Unknown command "${command}". Use audition or record.`);
    process.exitCode = 1;
  }
}

main().catch(error => { console.error((error as Error).message); process.exitCode = 1; });

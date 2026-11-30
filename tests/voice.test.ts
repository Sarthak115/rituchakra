import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { localizeStory, type Language } from '../data/translations';
import { voiceFiles } from '../data/voice/manifest';
import { storyForCompanion } from '../lib/story/engine';
import { voiceFile, voiceUrl } from '../lib/voice';
import { stories, voiceLines } from '../lib/voiceScript';

// Add a language here once every one of its lines is recorded; from then on a missing file fails the tests.
const complete: Language[] = ['en', 'hi', 'or'];

test('the voice script covers every spoken line, for both companions', () => {
  const files = new Set(voiceLines('en').map(line => line.file));
  for (const story of stories) for (const companion of ['aara', 'aarav'] as const) {
    for (const scene of Object.values(localizeStory(storyForCompanion(story, companion), 'en').scenes)) for (const line of scene.dialogue) {
      const speaker = line.speaker === 'companion' ? companion : line.speaker;
      assert.ok(files.has(voiceFile(speaker, line.text)), `${story.id} / ${line.id} is missing from the voice script`);
    }
  }
});

test('a recording belongs to one speaker and one exact text', () => {
  assert.equal(voiceFile('aara', 'Oh no… I think I have a stain.'), voiceFile('aara', 'Oh no… I think I have a stain.'));
  assert.notEqual(voiceFile('aara', 'Yes.'), voiceFile('aarav', 'Yes.'));
  assert.notEqual(voiceFile('dadi', 'Yes, let’s find out.'), voiceFile('dadi', 'Yes, let’s find out!'));
});

test('unrecorded lines have no voice, so the story falls back to text', () => {
  const unrecorded = voiceLines('en').find(line => !voiceFiles.en.includes(line.file));
  if (unrecorded) assert.equal(voiceUrl('en', unrecorded.speaker, unrecorded.text), null);
});

test('the manifest matches the recordings on disk, and none is out of date', () => {
  for (const language of ['en', 'hi', 'or'] as const) {
    const onDisk = existsSync(`public/audio/${language}`) ? readdirSync(`public/audio/${language}`).filter(name => name.endsWith('.mp3')).map(name => name.slice(0, -4)).sort() : [];
    assert.deepEqual([...voiceFiles[language]].sort(), onDisk, `run: npx tsx scripts/voice.ts manifest`);
    const current = new Set(voiceLines(language).map(line => line.file));
    for (const file of onDisk) assert.ok(current.has(file), `public/audio/${language}/${file}.mp3 no longer matches any line; re-record it`);
  }
});

for (const language of complete) test(`every ${language} line has a recording`, () => {
  const missing = voiceLines(language).filter(line => !voiceFiles[language].includes(line.file));
  assert.deepEqual(missing.map(line => line.file), []);
});

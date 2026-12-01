'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { AnimatePresence, m } from 'motion/react';
import { ArrowUpRight, BookOpenCheck, X } from 'lucide-react';
import { Character } from '@/components/characters/Character';
import { useLanguage } from '@/lib/useLanguage';
import { updateProgress } from '@/lib/story/useProgress';
import type { Language } from '@/data/translations';

// A ten-second welcome for first-time visitors: what RituChakra is, what you do, why to trust it, and
// how to start. Cards 1–3 move on by themselves (about 3 s each) until the visitor taps anything;
// the last card waits. The story lines shown are real lines from Dadi Ki Rasoi, already translated.
const languages: [Language, string][] = [['en', 'English'], ['hi', 'हिन्दी'], ['or', 'ଓଡ଼ିଆ']];
const cardCount = 4;
const cardTime = 3300;

export function WelcomeIntro({ onClose }: { onClose: () => void }) {
  const { t, language } = useLanguage();
  const [card, setCard] = useState(0);
  const [auto, setAuto] = useState(true);
  const last = card === cardCount - 1;
  // Changing the language restarts the card's timer, so there is time to read it in the new language.
  useEffect(() => {
    if (!auto || last) return;
    const timer = setTimeout(() => setCard(current => current + 1), cardTime);
    return () => clearTimeout(timer);
  }, [auto, last, card, language]);
  const goTo = (index: number) => { setAuto(false); setCard(Math.max(0, Math.min(cardCount - 1, index))); };

  const cards: ReactNode[] = [
    <>
      <div className="welcome-stage"><Character character="dadi" expression="happy" animation="talking"/></div>
      <h2>{t('Namaste! Welcome to RituChakra.')}</h2>
      <p>{t('Short, interactive stories about periods, for girls and boys alike.')}</p>
      <div className="welcome-languages" role="group" aria-label={t('Choose a language')} onClick={event => event.stopPropagation()}>
        {languages.map(([code, label]) => <button key={code} type="button" lang={code} aria-pressed={language === code} onClick={() => updateProgress(current => ({ ...current, language: code }))}>{label}</button>)}
      </div>
    </>,
    <>
      <div className="welcome-scene" aria-hidden="true">
        <p className="welcome-quote"><span>Dadi</span>{t('Dear, you shouldn’t go into the kitchen during your period.')}</p>
        <ol className="welcome-choices">
          {['But Dadi, why was it discouraged?', 'There’s nothing wrong with entering the kitchen during a period.', 'Dadi, who told you this?'].map((choice, i) =>
            <li key={choice} className={i === 0 ? 'is-picked' : ''}><span>{String(i + 1).padStart(2, '0')}</span>{t(choice)}<ArrowUpRight size={15}/></li>)}
        </ol>
      </div>
      <h2>{t('You choose what to say.')}</h2>
      <p>{t('Dadi, Aara and Aarav respond to your choice.')}</p>
    </>,
    <>
      <div className="welcome-science" aria-hidden="true">
        <p className="welcome-science-title"><BookOpenCheck size={19}/>{t('Science Check')}</p>
        <p className="welcome-belief">“{t('During a period, one should stay out of the kitchen.')}”</p>
        <p className="welcome-motto">{t('Respect the person. Question the belief. Verify the fact.')}</p>
      </div>
      <h2>{t('Then check the facts.')}</h2>
      <p>{t('Every fact is checked against WHO, UNICEF and UNFPA.')}</p>
    </>,
    <>
      <div className="welcome-stage welcome-pair"><Character character="aara" expression="happy" animation="idle"/><Character character="aarav" expression="happy" animation="idle"/></div>
      <h2>{t('Choose Aara or Aarav, then tap an island to start.')}</h2>
      <button type="button" className="welcome-start" onClick={onClose}>{t('Start playing')}<ArrowUpRight size={18}/></button>
    </>,
  ];

  return <DialogPrimitive.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="welcome-overlay"/>
      <DialogPrimitive.Content className="welcome-dialog" aria-describedby={undefined} onPointerDown={() => setAuto(false)} onKeyDown={event => {
        if (event.key === 'ArrowRight') goTo(card + 1);
        if (event.key === 'ArrowLeft') goTo(card - 1);
      }}>
        <DialogPrimitive.Title className="sr-only">{t('How it works')}</DialogPrimitive.Title>
        <DialogPrimitive.Close className="welcome-close" aria-label={t('Close')}><X size={18}/></DialogPrimitive.Close>
        <div className="welcome-body" onClick={() => { if (!last) goTo(card + 1); }} aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <m.div key={card} className={`welcome-card welcome-card-${card + 1}`} initial={{ opacity: 0, x: 26 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -26 }} transition={{ duration: 0.28 }}>
              {cards[card]}
            </m.div>
          </AnimatePresence>
        </div>
        <div className="welcome-footer">
          <div className="welcome-dots">
            {cards.map((_, i) => <button key={i} type="button" className={i === card ? `is-active ${auto && !last ? 'is-timing' : ''}` : ''} aria-label={`${t('Card')} ${i + 1}`} aria-current={i === card ? 'step' : undefined} onClick={() => goTo(i)}/>)}
          </div>
          {last ? <span/> : <span className="welcome-footer-actions">
            <button type="button" className="welcome-skip" onClick={onClose}>{t('Skip')}</button>
            <button type="button" className="welcome-next" onClick={() => goTo(card + 1)}>{t('Next')}<ArrowUpRight size={15}/></button>
          </span>}
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>;
}

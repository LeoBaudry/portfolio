import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';

// Staggered text roll (styles: global.css, .roll-*).
//
// - Hover: any [data-roll] element. Its letters roll up out of their masks,
//   letter after letter, while their copies roll in from below; leaving,
//   the same roll again, upwards too. The hover is caught on the closest link / button (the
//   whole Contact button, not just its label). Mouse and keyboard focus
//   only - a tap has no hover.
// - splitChars() is also used without the copies by the menu bar's page
//   name (menu/menu.ts): its letters leave upwards one by one as the menu
//   opens, and rise back in as it closes.

gsap.registerPlugin(CustomEase);

const EASE = CustomEase.create('textRoll', '0.76, 0, 0.24, 1');
const ROLL = 0.55;
const EACH = 0.02;
// A long label still finishes in step with a short one.
const MAX_SPREAD = 0.18;

export function rollStagger(count: number): number {
  return Math.min(EACH, MAX_SPREAD / Math.max(1, count - 1));
}

// Splits `el`'s text into words of masked letters and returns the moving
// part of each letter. `copy`: each letter carries its copy below it (the
// hover roll). Run again on the same element after changing its text.
export function splitChars(el: HTMLElement, copy = false): HTMLElement[] {
  const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  el.textContent = '';
  const sr = document.createElement('span');
  sr.className = 'roll-sr';
  sr.textContent = text;
  el.append(sr);
  const chars: HTMLElement[] = [];
  text.split(' ').forEach((word, i) => {
    if (i > 0) el.append(' ');
    const wordEl = document.createElement('span');
    wordEl.className = 'roll-word';
    wordEl.setAttribute('aria-hidden', 'true');
    for (const char of word) {
      const mask = document.createElement('span');
      mask.className = 'roll-char';
      const inner = document.createElement('span');
      inner.className = 'roll-in';
      inner.textContent = char;
      if (copy) inner.dataset.char = char;
      mask.append(inner);
      wordEl.append(mask);
      chars.push(inner);
    }
    el.append(wordEl);
  });
  return chars;
}

// Every [data-roll] not set up yet under `root` (persisted menu pieces are
// only set up once).
export function initTextRoll(root: ParentNode = document): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.querySelectorAll<HTMLElement>('[data-roll]:not([data-roll-ready])').forEach((el) => {
    el.dataset.rollReady = 'true';
    const chars = splitChars(el, true);
    if (!chars.length) return;
    const trigger = el.closest<HTMLElement>('a, button') ?? el;
    trigger.dataset.rollTrigger = '';
    // In and out roll the same way, upwards (Leo, 2026-12-19): the copy is
    // the same text, so a letter resting up (copy showing) drops back
    // under its mask unseen and rolls up again. A letter still mid-roll
    // just carries on up: a quick in-out never jumps or turns back.
    const roll = () => {
      chars.forEach((char) => {
        if (Number(gsap.getProperty(char, 'yPercent')) <= -99.9) gsap.set(char, { yPercent: 0 });
      });
      gsap.to(chars, {
        yPercent: -100,
        duration: ROLL,
        ease: EASE,
        stagger: rollStagger(chars.length),
        overwrite: true,
      });
    };
    trigger.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') roll();
    });
    // Leaving straight onto another roll (menu link to menu link): no
    // second roll here - both at once read badly (Leo, 2026-12-19). A roll
    // still running just finishes, upwards.
    trigger.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'mouse') return;
      const next = event.relatedTarget instanceof Element ? event.relatedTarget.closest('[data-roll-trigger]') : null;
      if (next && next !== trigger) return;
      roll();
    });
    trigger.addEventListener('focus', () => {
      if (trigger.matches(':focus-visible')) roll();
    });
    trigger.addEventListener('blur', () => roll());
  });
}

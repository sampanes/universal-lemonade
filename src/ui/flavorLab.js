// src/ui/flavorLab.js -- the Flavor Lab card (Stage 5, src/data/flavors.ts): the new flavor's
// fruit and sugar, a glass of it, the flavors in stores so far, and what the taste testers
// said last time. Found like the golden recipe: the testers say which way to go.
// Once bought the lab first opens in two steps on this card (FLAVOR_LAB_SETUP), each with its
// own words and button, so a quick tap in the shop does not drop the kid straight into mixing.
import { session } from './session.js';
import { setText, setHTMLIfChanged, setHidden, setData, setClass, restartAnimation } from './dom.js';
import { tasteMood, setFace } from './recipeCard.js';
import { kidFlash } from './kidView.js';
import { confettiHTML } from './celebration.js';
import { FLAVORS, FLAVOR_LAB_SETUP } from '../data/flavors.ts';
import { fruitPic } from '../pictures.ts';

const $ = (id) => document.getElementById(id);

// A setup step: which one, what it is about, and the fruit shelf (filled by the first step).
function renderSetup(card, s, step) {
  const done = s.flavorLabSteps;
  if (card.dataset.setup === String(done)) return;
  card.dataset.setup = String(done);
  setText($('flavor-lab-setup-step'), `Opening the lab: step ${done + 1} of ${FLAVOR_LAB_SETUP.length}`);
  setText($('flavor-lab-setup-title'), step.title);
  setText($('flavor-lab-setup-text'), step.text);
  setText($('btn-flavor-lab-setup'), step.button);
  setClass($('flavor-lab-shelf'), 'stocked', done > 0);
  restartAnimation(card);
}

function renderLab(card, s, flavor) {
  if (card.dataset.flavor !== flavor.id) {
    card.dataset.flavor = flavor.id;
    card.style.setProperty('--drink', flavor.color);
    setText($('flavor-lab-name'), flavor.name);
    const icon = $('flavor-fruit-icon');
    icon.src = fruitPic(flavor.id);
    icon.alt = flavor.fruit;
    card.querySelectorAll('.flavor-glass-fruit').forEach(img => { img.src = fruitPic(flavor.id); });
  }
  const mix = s.flavorMix;
  setText($('lbl-fruit'), String(mix.fruit));
  setText($('lbl-fsugar'), String(mix.sugar));
  const fill = `${Math.round(30 + Math.min(1, (mix.fruit + mix.sugar) / 12) * 60)}%`;
  if (card.style.getPropertyValue('--fill') !== fill) card.style.setProperty('--fill', fill);
  const done = s.flavorsLaunched.length;
  setHTMLIfChanged($('flavor-lab-progress'), FLAVORS.map((f, i) =>
    `<span class="dot${i < done ? ' on' : ''}" style="${i < done ? `background:${f.color}` : ''}" title="${f.name}"></span>`).join('') +
    `<span class="label">${done} of ${FLAVORS.length} in stores</span>`);
  // Yesterday's tasting of this flavor (a new flavor has not been tasted yet).
  const last = s.lastDaySummary?.flavorTaste;
  const tasted = last && last.id === flavor.id ? last.review : null;
  setData($('flavor-lab-bubble'), 'mood', tasteMood(tasted));
  setFace($('flavor-lab-face'), tasted?.face);
  setText($('flavor-lab-say'), tasted ? `"${tasted.quote}"` : 'Pick the fruit and sugar. The taste testers try it when you open!');
}

export function renderFlavorLab(s) {
  const card = $('flavor-lab');
  const engine = session.engine;
  const step = engine.flavorLabSetupStep();
  const flavor = engine.currentFlavor();
  setHidden(card, !step && !flavor);
  setClass(card, 'setting-up', !!step);
  if (step) renderSetup(card, s, step);
  else if (flavor) renderLab(card, s, flavor);
}

// A setup tap. The last one opens the lab: confetti over the card and a cheer.
function setUp() {
  const engine = session.engine;
  if (!engine.setUpFlavorLab()) return;
  const open = !engine.flavorLabSetupStep();
  kidFlash(open ? 'cheer' : 'determined', 2500);
  if (!open) return;
  const card = $('flavor-lab');
  delete card.dataset.setup;
  card.querySelector('.flavor-lab-confetti')?.remove();
  card.insertAdjacentHTML('beforeend', `<div class="flavor-lab-confetti" aria-hidden="true">${confettiHTML(18, 0.1)}</div>`);
  restartAnimation(card);
  setTimeout(() => card.querySelector('.flavor-lab-confetti')?.remove(), 2600);
}

export function initFlavorLab() {
  for (const item of ['fruit', 'sugar']) {
    const id = item === 'fruit' ? 'fruit' : 'fsugar';
    $(`btn-${id}-down`).onclick = () => session.engine.adjustFlavor(item, -1);
    $(`btn-${id}-up`).onclick = () => session.engine.adjustFlavor(item, 1);
  }
  $('flavor-lab-shelf').innerHTML = FLAVORS.map(f => `<img src="${fruitPic(f.id)}" alt="${f.fruit}" />`).join('');
  $('btn-flavor-lab-setup').onclick = setUp;
}

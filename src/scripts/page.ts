// Northgate v5: smooth scrolling (Lenis), scroll animation (GSAP + ScrollTrigger), interactions and booking tracking.
// Everything animated is skipped when the visitor prefers reduced motion; the page then works as a plain static page.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

declare global { interface Window { dataLayer: Record<string, unknown>[] } }

const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const gbp = (n: number, dp = 0) => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const track = (event: string, data: Record<string, unknown> = {}) => { (window.dataLayer = window.dataLayer || []).push({ event, ...data }); };
const EASE = 'power4.out';
const PRICE = 2250;
const APR = 0.099;

const monthly = (p: number, apr: number, n: number) => {
  if (apr === 0) return p / n;
  const r = Math.pow(1 + apr, 1 / 12) - 1;
  return (p * r) / (1 - Math.pow(1 + r, -n));
};

// Free consultation days: weekdays starting at least two days from today
function nextDays(n: number) {
  const out: Date[] = [];
  const d = new Date();
  d.setDate(d.getDate() + 2);
  while (out.length < n) {
    if (d.getDay() !== 0 && d.getDay() !== 6) out.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}
const fmtDay = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const nextSlot = () => fmtDay(nextDays(1)[0]);

export function initPage() {
  const reduced = document.documentElement.classList.contains('rm');
  let lenis: Lenis | null = null;

  // ---------- Smooth scrolling ----------
  if (!reduced) {
    lenis = new Lenis({ lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis!.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  $$<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
    a.addEventListener('click', (e) => {
      const target = document.querySelector(a.getAttribute('href')!);
      if (!target) return;
      e.preventDefault();
      lenis ? lenis.scrollTo(target as HTMLElement, { offset: -16, duration: 1.4 }) : target.scrollIntoView();
    }),
  );

  // ---------- Call tracking ----------
  $$<HTMLAnchorElement>('[data-call]').forEach((a) => a.addEventListener('click', () => track('call_click', { location: a.dataset.call })));

  // ---------- Next available slot (shown in every booking card) ----------
  const slot = nextSlot();
  $$('[data-next-slot]').forEach((el) => (el.textContent = slot));

  // ---------- Booking cards (two steps) ----------
  type Card = { form: HTMLFormElement; pick: (choice: string) => void; setEstimate: (text: string) => void };
  const cards = new Map<string, Card>();
  $$<HTMLFormElement>('[data-booking]').forEach((form) => {
    const step1 = $('[data-step="1"]', form);
    const step2 = $('[data-step="2"]', form);
    const done = $('[data-done]', form);
    const label = $('[data-step-label]', form);
    const bar = $('[data-progress]', form);
    const err = (k: string, on: boolean) => $(`[data-err="${k}"]`, form).classList.toggle('hidden', !on);
    const goTo = (n: 1 | 2, focus = true) => {
      step1.hidden = n !== 1; step2.hidden = n !== 2;
      label.textContent = `${n} of 2`; bar.style.width = n === 1 ? '50%' : '100%';
      if (focus) (n === 2 ? $<HTMLInputElement>('[name="name"]', form) : $<HTMLElement>('[data-choice]', form)).focus({ preventScroll: true });
      if (!reduced) gsap.fromTo(n === 2 ? step2 : step1, { autoAlpha: 0, x: n === 2 ? 24 : -24 }, { autoAlpha: 1, x: 0, duration: 0.5, ease: EASE });
    };
    const pick = (choice: string, focus = true) => {
      $$('[data-choice]', form).forEach((x) => x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.choice === choice)));
      $<HTMLInputElement>('[name="teeth"]', form).value = choice;
      $('[data-picked]', form).textContent = choice.toLowerCase();
      track('booking_step1', { form: form.id, choice });
      goTo(2, focus);
    };
    $$<HTMLButtonElement>('[data-choice]', form).forEach((b) => b.addEventListener('click', () => pick(b.dataset.choice!)));
    $('[data-back]', form).addEventListener('click', () => goTo(1));
    form.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.name === 'name' || t.name === 'phone') err(t.name, false); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = new FormData(form);
      const name = String(d.get('name') || '').trim();
      const phone = String(d.get('phone') || '').replace(/[\s()-]/g, '');
      const nameOk = name.length >= 2, phoneOk = /^(\+44|0)\d{9,10}$/.test(phone);
      err('name', !nameOk); err('phone', !phoneOk);
      if (!nameOk) return $<HTMLElement>('[name="name"]', form).focus();
      if (!phoneOk) return $<HTMLElement>('[name="phone"]', form).focus();
      const day = String(d.get('day') || '');
      $('[data-done-time]', form).textContent = 'in the ' + String(d.get('time') || 'morning').toLowerCase() + (day ? `, to book you in for ${day}` : '');
      step2.hidden = true; done.hidden = false; label.textContent = 'Done'; bar.style.width = '100%';
      $$('[data-reassure]', form).forEach((r) => r.classList.add('hidden'));
      track('booking_submit', { form: form.id, teeth: d.get('teeth'), time: d.get('time'), day: d.get('day') || undefined, estimate: d.get('estimate') || undefined });
      done.focus();
      if (!reduced) gsap.from(done, { autoAlpha: 0, y: 16, duration: 0.6, ease: EASE });
    });
    cards.set(form.id, { form, pick: (c) => pick(c, false), setEstimate: (t) => ($<HTMLInputElement>('[name="estimate"]', form).value = t) });
  });

  // ---------- Booking drawer ----------
  const drawer = $('[data-drawer]');
  const panel = $('[data-drawer-panel]');
  const overlay = $('[data-drawer-overlay]');
  const note = $('[data-estimate-note]');
  const drawerCard = cards.get('drawer-form')!;
  let lastFocus: HTMLElement | null = null;
  const openDrawer = (opts: { source?: string; choice?: string; estimate?: string } = {}) => {
    lastFocus = document.activeElement as HTMLElement;
    drawer.classList.remove('invisible');
    drawer.setAttribute('aria-hidden', 'false');
    note.hidden = !opts.estimate;
    if (opts.estimate) { note.textContent = `Your estimate: ${opts.estimate}`; drawerCard.setEstimate(opts.estimate); }
    if (opts.choice) drawerCard.pick(opts.choice);
    requestAnimationFrame(() => { overlay.classList.replace('opacity-0', 'opacity-100'); panel.style.translate = '0 0'; });
    lenis?.stop();
    track('booking_open', { source: opts.source || 'unknown' });
    setTimeout(() => (opts.choice ? $<HTMLElement>('[name="name"]', panel) : $<HTMLElement>('[data-choice]', panel)).focus(), 380);
  };
  const closeDrawer = () => {
    overlay.classList.replace('opacity-100', 'opacity-0');
    panel.style.translate = '';
    drawer.setAttribute('aria-hidden', 'true');
    setTimeout(() => drawer.classList.add('invisible'), 500);
    lenis?.start();
    lastFocus?.focus();
  };
  let estimateText = '';
  $$<HTMLElement>('[data-open-booking]').forEach((b) =>
    b.addEventListener('click', () => openDrawer({ source: b.dataset.source, estimate: b.hasAttribute('data-with-estimate') ? estimateText : undefined })),
  );
  $$<HTMLButtonElement>('[data-quick]').forEach((b) => b.addEventListener('click', () => openDrawer({ source: 'hero-quick', choice: b.dataset.quick })));
  $$('[data-close-booking]').forEach((b) => b.addEventListener('click', closeDrawer));
  overlay.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.getAttribute('aria-hidden') === 'false') closeDrawer(); });

  // ---------- Final section: tap a free consultation day; it goes into the booking card ----------
  const finalForm = document.getElementById('final-form');
  const days = nextDays(3);
  $$<HTMLButtonElement>('[data-day]').forEach((b) => {
    const d = days[Number(b.dataset.day)];
    $('[data-day-name]', b).textContent = d.toLocaleDateString('en-GB', { weekday: 'long' });
    $('[data-day-num]', b).textContent = String(d.getDate());
    $('[data-day-mon]', b).textContent = d.toLocaleDateString('en-GB', { month: 'long' });
    b.setAttribute('aria-label', `Prefer ${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}`);
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      $$('[data-day]').forEach((o) => o.setAttribute('aria-pressed', String(o === b && on)));
      if (!finalForm) return;
      const label = fmtDay(d);
      $<HTMLInputElement>('[name="day"]', finalForm).value = on ? label : '';
      $('[data-slot-label]', finalForm).textContent = on ? 'Your preferred day:' : 'Next free consultation:';
      $('[data-next-slot]', finalForm).textContent = on ? label : slot;
      if (on) track('booking_day', { day: label });
      if (on && !reduced) gsap.fromTo(finalForm, { y: 0 }, { y: -6, duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out' });
    });
  });

  // ---------- Scan: chips and pins choose a finding; cycles on its own until the visitor picks one ----------
  const chips = $$<HTMLButtonElement>('[data-finding]');
  let scanTimer = 0, scanIndex = 0, scanTouched = false;
  // The finding card sits beside the active pin. It tries right, left, above and below, and takes the first spot
  // that stays inside the image and does not cover another pin. A small tail points at the pin.
  const stage = document.querySelector<HTMLElement>('[data-scan-stage]');
  const callout = document.querySelector<HTMLElement>('[data-callout]');
  const tail = callout?.querySelector<HTMLElement>('[data-tail]');
  const pins = $$<HTMLElement>('[data-pin]');
  let placed = false;
  const placeCallout = (i: number) => {
    if (!stage || !callout || !tail) return;
    if (window.innerWidth < 640) { callout.style.cssText = ''; return; }
    const W = stage.offsetWidth, H = stage.offsetHeight, cw = callout.offsetWidth, ch = callout.offsetHeight;
    const pt = (el: HTMLElement) => ({ x: (Number(el.dataset.x) / 100) * W, y: (Number(el.dataset.y) / 100) * H });
    const p = pt(pins[i]);
    const others = pins.filter((_, j) => j !== i).map(pt);
    const gap = 30, pad = 14, clampY = (y: number) => Math.min(Math.max(y, pad), H - ch - pad), clampX = (x: number) => Math.min(Math.max(x, pad), W - cw - pad);
    const options = [
      { side: 'left', x: p.x + gap, y: clampY(p.y - ch / 2) },
      { side: 'right', x: p.x - gap - cw, y: clampY(p.y - ch / 2) },
      { side: 'bottom', x: clampX(p.x - cw / 2), y: p.y - gap - ch },
      { side: 'top', x: clampX(p.x - cw / 2), y: p.y + gap },
    ];
    const fits = (o: { x: number; y: number }) => o.x >= pad && o.y >= pad && o.x + cw <= W - pad && o.y + ch <= H - pad;
    const hits = (o: { x: number; y: number }) => others.filter((q) => q.x > o.x - 24 && q.x < o.x + cw + 24 && q.y > o.y - 24 && q.y < o.y + ch + 24).length;
    const best = options.filter(fits).sort((a, b) => hits(a) - hits(b))[0] || options[0];
    // Tail on the card edge facing the pin (side = which edge of the card it sits on)
    const t = 8;
    const tx = best.side === 'left' ? -t : best.side === 'right' ? cw - t : Math.min(Math.max(p.x - best.x - t, 18), cw - 34);
    const ty = best.side === 'bottom' ? ch - t : best.side === 'top' ? -t : Math.min(Math.max(p.y - best.y - t, 18), ch - 34);
    gsap.set(tail, { left: tx, top: ty });
    if (reduced || !placed) gsap.set(callout, { x: best.x, y: best.y, autoAlpha: 1 });
    else gsap.to(callout, { x: best.x, y: best.y, autoAlpha: 1, duration: 0.6, ease: 'power3.out' });
    placed = true;
  };
  window.addEventListener('resize', () => { placed = false; placeCallout(scanIndex); });
  if (stage && 'ResizeObserver' in window) new ResizeObserver(() => { placed = false; placeCallout(scanIndex); }).observe(stage);

  const showFinding = (i: number) => {
    scanIndex = i;
    chips.forEach((b) => b.setAttribute('aria-selected', String(Number(b.dataset.finding) === i)));
    $$('[data-pin]').forEach((p) => (p.dataset.on = String(Number(p.dataset.pin) === i)));
    $$('[data-finding-card]').forEach((c) => (c.dataset.on = String(Number(c.dataset.findingCard) === i)));
    placeCallout(i);
  };
  const touch = (i: number) => { scanTouched = true; clearInterval(scanTimer); showFinding(i); };
  chips.forEach((b) => b.addEventListener('click', () => touch(Number(b.dataset.finding))));
  $$<HTMLButtonElement>('[data-pin]').forEach((b) => b.addEventListener('click', () => touch(Number(b.dataset.pin))));

  // ---------- Price: one engine for both layouts (A is default, B shows with ?price=b) ----------
  const payment = (teeth: number, plan: number) =>
    plan === 0 ? teeth * PRICE : Math.round(monthly(teeth * PRICE, plan === 12 ? 0 : APR, plan) * 100) / 100;
  const implants = (n: number) => `${n} ${n === 1 ? 'implant' : 'implants'}`;
  $$<HTMLElement>('[data-calc]').forEach((calc) => {
    const q = <T extends Element = HTMLElement>(sel: string) => calc.querySelector<T>(sel);
    const qa = <T extends Element = HTMLElement>(sel: string) => [...calc.querySelectorAll<T>(sel)];
    const terms = [12, 24, 36, 48, 60];
    let teeth = 1, plan = 12, shown = payment(1, 12), lastMonthly = 12;
    const headline = q('[data-headline]')!;
    const set = (sel: string, text: string) => { const el = q(sel); if (el) el.textContent = text; };
    const update = () => {
      const full = plan === 0;
      const value = payment(teeth, plan);
      const total = full ? value : Math.round(value * plan * 100) / 100;
      const dp = full ? 0 : 2;
      if (reduced) headline.textContent = gbp(value, dp);
      else { const o = { v: shown }; gsap.to(o, { v: value, duration: 0.6, ease: 'power3.out', onUpdate: () => (headline.textContent = gbp(o.v, dp)) }); }
      shown = value;
      set('[data-per]', full ? '' : '/mo');
      set('[data-headline-label]', full ? 'Your total' : 'Your monthly payment');
      set('[data-sum-teeth]', `${implants(teeth)} with ${teeth === 1 ? 'crown' : 'crowns'}`);
      set('[data-sum-total]', gbp(total, plan === 12 || full ? 0 : 2));
      const planText = full ? 'Paid in full' : plan === 12 ? '12 months at 0% APR' : `${plan} months at 9.9% APR`;
      set('[data-sum-plan]', planText);
      set('[data-sub]', full ? `${implants(teeth)}, paid in full` : `${planText} · ${gbp(total, plan === 12 ? 0 : 2)} in total`);
      const perDay = q('[data-perday-wrap]');
      if (perDay) { perDay.style.visibility = full ? 'hidden' : ''; set('[data-perday]', gbp((value * 12) / 365, 2)); }
      // A: live monthly price on every plan row
      qa('[data-plan-price]').forEach((el) => { const p = Number(el.dataset.planPrice); el.textContent = p === 0 ? gbp(teeth * PRICE) : `${gbp(payment(teeth, p), 2)}/mo`; });
      // B: bar heights follow each term's monthly price; the stepper and range follow the state
      const max = payment(teeth, 12);
      qa('[data-term]').forEach((b) => {
        const t = Number(b.dataset.term), v = payment(teeth, t);
        $('[data-bar]', b).style.height = `${Math.max(14, (v / max) * 100) - 12}%`;
        $('[data-bar-val]', b).textContent = gbp(Math.round(v), 0);
        b.setAttribute('aria-checked', String(!full && t === plan));
      });
      const chart = q('[data-chart]'); if (chart) chart.style.opacity = full ? '0.45' : '';
      const range = q<HTMLInputElement>('[data-term-range]'); if (range && !full) range.value = String(terms.indexOf(plan));
      set('[data-teeth-num]', String(teeth)); set('[data-teeth-word]', teeth === 1 ? 'tooth' : 'teeth');
      qa<HTMLButtonElement>('[data-teeth-step]').forEach((b) => (b.disabled = (b.dataset.teethStep === '-1' && teeth === 1) || (b.dataset.teethStep === '1' && teeth === 4)));
      q('[data-full]')?.setAttribute('aria-pressed', String(full));
      if (calc.offsetParent !== null) estimateText = full ? `${implants(teeth)}, ${gbp(value)} paid in full` : `${implants(teeth)}, ${gbp(value, 2)} a month over ${plan} months`;
    };
    set('[data-rep]', gbp(payment(1, 36), 2));
    // A controls
    qa<HTMLButtonElement>('[data-n]').forEach((b) => b.addEventListener('click', () => {
      qa('[data-n]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      teeth = Number(b.dataset.n); update();
    }));
    qa<HTMLButtonElement>('[data-plan]').forEach((b) => b.addEventListener('click', () => {
      qa('[data-plan]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      plan = Number(b.dataset.plan); update();
    }));
    // B controls
    qa<HTMLButtonElement>('[data-teeth-step]').forEach((b) => b.addEventListener('click', () => { teeth = Math.min(4, Math.max(1, teeth + Number(b.dataset.teethStep))); update(); }));
    qa<HTMLButtonElement>('[data-term]').forEach((b) => b.addEventListener('click', () => { plan = lastMonthly = Number(b.dataset.term); update(); }));
    q<HTMLInputElement>('[data-term-range]')?.addEventListener('input', (e) => { plan = lastMonthly = terms[Number((e.target as HTMLInputElement).value)]; update(); });
    q('[data-full]')?.addEventListener('click', () => { plan = plan === 0 ? lastMonthly : 0; update(); });
    update();
  });

  // ---------- FAQ: topic filter, and only one answer open at a time ----------
  const faqQs = $$<HTMLButtonElement>('[data-faq-q]');
  const setOpen = (q: HTMLButtonElement | null) => faqQs.forEach((o) => {
    const on = o === q;
    o.setAttribute('aria-expanded', String(on));
    document.getElementById(o.getAttribute('aria-controls')!)!.dataset.open = String(on);
  });
  $$<HTMLButtonElement>('[data-topic]').forEach((tab) => tab.addEventListener('click', () => {
    if (tab.getAttribute('aria-selected') === 'true') return;
    const key = tab.dataset.topic!;
    $$('[data-topic]').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    $('#faq-list').setAttribute('aria-labelledby', tab.id);
    const items = $$('[data-faq-item]');
    items.forEach((it) => (it.dataset.hide = String(it.dataset.faqItem !== key)));
    const shown = items.filter((it) => it.dataset.hide === 'false');
    setOpen($<HTMLButtonElement>('[data-faq-q]', shown[0]));
    if (!reduced) gsap.fromTo(shown, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.55, ease: EASE, stagger: 0.07 });
    track('faq_topic', { topic: key });
    setTimeout(() => ScrollTrigger.refresh(), 520);
  }));
  faqQs.forEach((q) => q.addEventListener('click', () => {
    const opening = q.getAttribute('aria-expanded') !== 'true';
    faqQs.forEach((o) => {
      const on = o === q && opening;
      o.setAttribute('aria-expanded', String(on));
      document.getElementById(o.getAttribute('aria-controls')!)!.dataset.open = String(on);
    });
    setTimeout(() => ScrollTrigger.refresh(), 520);
  }));

  // ---------- Designer tag: shows once the hero is scrolled past, so it never sits on the hero content ----------
  const credit = document.querySelector<HTMLElement>('[data-credit]');
  const heroEl = document.querySelector('[data-hero-type]')?.closest('.screen');
  if (credit && heroEl) new IntersectionObserver(([e]) => (credit.dataset.on = String(!e.isIntersecting)), { threshold: 0.15 }).observe(heroEl);

  // ---------- Sticky mobile CTA ----------
  const sticky = $('[data-sticky]');
  const vis = new Map<Element, boolean>();
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => vis.set(e.target, e.isIntersecting));
    const hide = [...vis.values()].some(Boolean);
    sticky.classList.toggle('translate-y-[120%]', hide);
    document.documentElement.dataset.stickyOn = String(!hide);
  }, { threshold: 0.1 });
  [$('[data-hero-cta]'), $('#book')].forEach((el) => { vis.set(el, el === $('[data-hero-cta]')); io.observe(el); });

  const fmtCount = (el: HTMLElement, v: number) => {
    const dp = Number(el.dataset.dp || 0);
    el.textContent = v.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  };

  if (reduced) {
    $$('[data-sw]').forEach((w) => (w.style.opacity = '1'));
    $('[data-intro]').remove();
    scanTimer = window.setInterval(() => { if (!scanTouched) showFinding((scanIndex + 1) % chips.length); }, 4000);
    return;
  }

  // ================= MOTION (only when allowed) =================

  $$('[data-anim="words"]').forEach((el) => {
    el.innerHTML = el.textContent!.trim().split(/\s+/).map((w) => `<span class="w"><span>${w}</span></span>`).join(' ');
    gsap.set(el, { autoAlpha: 1 });
    gsap.from($$('.w > span', el), { yPercent: 110, duration: 1, ease: EASE, stagger: 0.05, scrollTrigger: { trigger: el, start: 'top 85%' } });
  });
  const inHero = (el: Element) => !!el.closest('.screen')?.querySelector('[data-hero-type]');
  $$('[data-anim="rise"]').filter((el) => !inHero(el)).forEach((el) => {
    gsap.fromTo(el, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 1, ease: EASE, scrollTrigger: { trigger: el, start: 'top 88%' } });
  });
  $$('[data-anim="clip"]').forEach((el) => {
    gsap.fromTo(el, { autoAlpha: 1, clipPath: 'inset(16% 8% 16% 8% round 1.5rem)' }, { clipPath: 'inset(0% 0% 0% 0% round 1.5rem)', duration: 1.3, ease: 'power3.inOut', scrollTrigger: { trigger: el, start: 'top 82%' } });
  });
  // Tiles and cards rise in groups
  const tileGroups = new Map<Element, HTMLElement[]>();
  $$('[data-anim="tile"]').forEach((el) => { const p = el.parentElement!; tileGroups.set(p, [...(tileGroups.get(p) || []), el]); });
  tileGroups.forEach((els, parent) => {
    gsap.fromTo(els, { autoAlpha: 0, y: 50, scale: 0.97 }, { autoAlpha: 1, y: 0, scale: 1, duration: 1, ease: EASE, stagger: 0.1, scrollTrigger: { trigger: parent, start: 'top 82%' } });
  });

  // Parallax: dentist portrait drifts
  $$('[data-parallax]').forEach((el) => {
    gsap.fromTo(el, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // Final section: the photo eases out of a slight zoom and drifts as the panel scrolls in; day tiles pop in
  const finalImg = document.querySelector('[data-final-img]');
  if (finalImg) gsap.fromTo(finalImg, { scale: 1.22, yPercent: -4 }, { scale: 1.06, yPercent: 4, ease: 'none', scrollTrigger: { trigger: '[data-final]', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.fromTo('[data-day]', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: EASE, stagger: 0.08, clearProps: 'transform', scrollTrigger: { trigger: '[data-final]', start: 'top 70%' } });

  // Intro, then hero entrance
  const heroWords = $$('[data-hero-type] .w > span');
  const stackCards = $$<HTMLImageElement>('[data-card]');
  const heroRise = $$('[data-anim="rise"]').filter(inHero);
  gsap.set(heroWords, { yPercent: 110 });
  gsap.set(stackCards, { scale: 0.4, autoAlpha: 0, rotate: 0 });
  gsap.set(heroRise, { autoAlpha: 0, y: 30 });
  const intro = $('[data-intro]');
  const seen = sessionStorage.getItem('ng-intro') === '1';
  const tl = gsap.timeline({ defaults: { ease: EASE } });
  if (!seen) {
    sessionStorage.setItem('ng-intro', '1');
    lenis?.stop();
    tl.from('[data-intro-word]', { yPercent: 110, duration: 0.7 })
      .to(intro, { yPercent: -100, duration: 0.8, ease: 'power4.inOut' }, '+=0.15')
      .add(() => { intro.remove(); lenis?.start(); });
  } else intro.remove();
  tl.to(heroWords, { yPercent: 0, duration: 1.1, stagger: 0.08 }, seen ? 0 : '-=0.45')
    .to(stackCards, { autoAlpha: 1, scale: 1, rotate: (i) => [-4, 5, -8, 9][i] ?? 0, duration: 1, stagger: 0.07, ease: 'back.out(1.6)' }, '<0.25')
    .to(heroRise, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.08 }, '<0.2')
    .add(startShuffle);

  function startShuffle() {
    const order = [...stackCards];
    const rot = [-4, 5, -8, 9];
    const step = () => {
      const top = order.shift()!;
      order.push(top);
      gsap.timeline()
        .to(top, { xPercent: 70, yPercent: -12, rotate: 18, duration: 0.45, ease: 'power2.in' })
        .add(() => order.forEach((c, i) => (c.style.zIndex = String(order.length - i))))
        .to(top, { xPercent: 0, yPercent: 0, duration: 0.55, ease: 'power3.out' })
        .to(order, { rotate: (i) => rot[i], duration: 0.6, ease: 'power3.out' }, '<');
    };
    gsap.delayedCall(2.2, function loop() { if (!document.hidden) step(); gsap.delayedCall(2.6, loop); });
  }

  // Moving words: constant marquee that speeds up with scroll velocity
  const mqTween = gsap.to('[data-marquee]', { xPercent: -50, duration: 32, ease: 'none', repeat: -1 });
  ScrollTrigger.create({
    onUpdate: (self) => {
      const v = Math.min(Math.abs(self.getVelocity()) / 400, 5);
      gsap.to(mqTween, { timeScale: 1 + v, duration: 0.2, overwrite: true });
      gsap.to(mqTween, { timeScale: 1, duration: 1.2, delay: 0.25, overwrite: false });
    },
  });

  // Statement: words fill in as you scroll
  gsap.fromTo('[data-sw]', { opacity: 0.14 }, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: '[data-scrub]', start: 'top 80%', end: 'bottom 45%', scrub: true } });

  // Counters and the £270 to £0 countdown
  $$('[data-count]').forEach((el) => {
    const o = { v: 0 }; fmtCount(el, 0);
    gsap.to(o, { v: Number(el.dataset.count), duration: 1.8, ease: 'power2.out', onUpdate: () => fmtCount(el, o.v), scrollTrigger: { trigger: el, start: 'top 90%' } });
  });
  const cd = document.querySelector<HTMLElement>('[data-countdown]');
  if (cd) {
    const o = { v: 270 }; cd.textContent = '270';
    gsap.to(o, { v: 0, duration: 1.8, ease: 'power2.inOut', onUpdate: () => (cd.textContent = String(Math.round(o.v))), scrollTrigger: { trigger: cd, start: 'top 90%' } });
  }

  // Scan: pins pop in, then cycle while the section is on screen
  gsap.fromTo('[data-pin]', { scale: 0, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.6, stagger: 0.15, ease: 'back.out(2)', clearProps: 'transform,opacity,visibility', scrollTrigger: { trigger: '[data-finding]', start: 'top 95%' } });
  ScrollTrigger.create({
    trigger: '[data-finding]', start: 'top bottom', end: 'bottom top',
    onToggle: (self) => {
      clearInterval(scanTimer);
      if (self.isActive && !scanTouched) scanTimer = window.setInterval(() => showFinding((scanIndex + 1) % chips.length), 3200);
    },
  });

  // Journey: spine draws, dots light up, photos move in layers (parallax)
  const journey = document.querySelector<HTMLElement>('[data-journey]');
  if (journey) {
    gsap.to('[data-spine]', { scaleY: 1, ease: 'none', scrollTrigger: { trigger: journey, start: 'top 60%', end: 'bottom 60%', scrub: true } });
    $$('[data-stage]', journey).forEach((st) => {
      const dot = $('[data-dot]', st);
      ScrollTrigger.create({ trigger: st, start: 'top 60%', end: 'max', onToggle: (s) => { const on = s.isActive; dot.classList.toggle('bg-cobalt', on); dot.classList.toggle('text-white', on); dot.classList.toggle('bg-cloud', !on); } });
      const wrap = $('[data-depth]', st);
      const depth = Number(wrap.dataset.depth);
      const scrub = { trigger: st, start: 'top bottom', end: 'bottom top', scrub: true };
      gsap.fromTo(wrap, { y: 70 * depth }, { y: -70 * depth, ease: 'none', scrollTrigger: scrub });
      gsap.fromTo($('[data-parallax-img]', st), { yPercent: -10 }, { yPercent: 10, ease: 'none', scrollTrigger: scrub });
      gsap.fromTo($('[data-float]', st), { y: 60 }, { y: -40, ease: 'none', scrollTrigger: scrub });
    });
  }

  // Review faces bob gently
  $$('[data-faces] img').forEach((f, i) => gsap.to(f, { y: '+=8', duration: 2 + (i % 3) * 0.4, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * 0.15 }));

  // Magnetic primary buttons on mouse devices
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('.btn-primary').forEach((b) => {
      const xTo = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'power3.out' });
      const yTo = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'power3.out' });
      b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * 0.18); yTo((e.clientY - r.top - r.height / 2) * 0.3); });
      b.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });
  }

  window.addEventListener('load', () => ScrollTrigger.refresh());
}

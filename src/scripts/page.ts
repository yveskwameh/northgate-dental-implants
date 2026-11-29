// Northgate v3: smooth scrolling (Lenis), scroll animation (GSAP + ScrollTrigger) and all page interactions.
// Everything animated is skipped when the visitor prefers reduced motion; the page then works as a plain static page.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const gbp = (n: number, dp = 0) => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const EASE = 'power4.out';

export function initPage() {
  const reduced = document.documentElement.classList.contains('rm');
  let lenis: Lenis | null = null;

  // ---------- Smooth scrolling ----------
  if (!reduced) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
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

  // ---------- Booking drawer ----------
  const drawer = $('[data-drawer]');
  const panel = $('[data-drawer-panel]');
  const overlay = $('[data-drawer-overlay]');
  let lastFocus: HTMLElement | null = null;
  const openDrawer = () => {
    lastFocus = document.activeElement as HTMLElement;
    drawer.classList.remove('invisible');
    drawer.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => {
      overlay.classList.replace('opacity-0', 'opacity-100');
      panel.style.translate = '0 0';
    });
    lenis?.stop();
    setTimeout(() => $<HTMLElement>('[data-choice]', panel).focus(), 350);
  };
  const closeDrawer = () => {
    overlay.classList.replace('opacity-100', 'opacity-0');
    panel.style.translate = '';
    drawer.setAttribute('aria-hidden', 'true');
    setTimeout(() => drawer.classList.add('invisible'), 500);
    lenis?.start();
    lastFocus?.focus();
  };
  $$('[data-open-booking]').forEach((b) => b.addEventListener('click', openDrawer));
  $$('[data-close-booking]').forEach((b) => b.addEventListener('click', closeDrawer));
  overlay.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.getAttribute('aria-hidden') === 'false') closeDrawer(); });

  // ---------- Booking cards (two steps) ----------
  $$<HTMLFormElement>('[data-booking]').forEach((form) => {
    const step1 = $('[data-step="1"]', form);
    const step2 = $('[data-step="2"]', form);
    const done = $('[data-done]', form);
    const label = $('[data-step-label]', form);
    const bar = $('[data-progress]', form);
    const err = (k: string, on: boolean) => $(`[data-err="${k}"]`, form).classList.toggle('hidden', !on);
    const goTo = (n: 1 | 2) => {
      step1.hidden = n !== 1; step2.hidden = n !== 2;
      label.textContent = `${n} of 2`; bar.style.width = n === 1 ? '50%' : '100%';
      const target = n === 2 ? $<HTMLInputElement>('[name="name"]', form) : $<HTMLElement>('[data-choice]', form);
      target.focus({ preventScroll: true });
      if (!reduced) gsap.fromTo(n === 2 ? step2 : step1, { autoAlpha: 0, x: n === 2 ? 24 : -24 }, { autoAlpha: 1, x: 0, duration: 0.5, ease: EASE });
    };
    $$<HTMLButtonElement>('[data-choice]', form).forEach((b) => b.addEventListener('click', () => {
      $$('[data-choice]', form).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $<HTMLInputElement>('[name="teeth"]', form).value = b.dataset.choice!;
      $('[data-picked]', form).textContent = b.dataset.choice!.toLowerCase();
      goTo(2);
    }));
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
      $('[data-done-time]', form).textContent = 'in the ' + String(d.get('time')).split(' (')[0].toLowerCase();
      step2.hidden = true; done.hidden = false; label.textContent = 'Done'; bar.style.width = '100%';
      $('[data-reassure]', form).classList.add('hidden');
      done.focus();
      if (!reduced) gsap.from(done, { autoAlpha: 0, y: 16, duration: 0.6, ease: EASE });
    });
  });

  // ---------- What's included: tabs that swap the image card (hover on desktop, tap anywhere) ----------
  const tabs = $$<HTMLButtonElement>('[data-tab]');
  const showTab = (i: string) => {
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === i)));
    $$('[data-panel]').forEach((p) => (p.dataset.on = String(p.dataset.panel === i)));
  };
  tabs.forEach((t) => {
    t.addEventListener('click', () => showTab(t.dataset.tab!));
    t.addEventListener('mouseenter', () => { if (matchMedia('(hover: hover)').matches) showTab(t.dataset.tab!); });
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const n = (Number(t.dataset.tab) + (e.key === 'ArrowDown' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[n].focus(); showTab(String(n));
    });
  });

  // ---------- Scan pins: cycle on their own until the visitor picks one ----------
  const findings = $$<HTMLButtonElement>('[data-finding]');
  let scanTimer = 0, scanIndex = 0, scanTouched = false;
  const showFinding = (i: number) => {
    scanIndex = i;
    findings.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.finding) === i)));
    $$('[data-pin]').forEach((p) => (p.dataset.on = String(Number(p.dataset.pin) === i)));
  };
  findings.forEach((b) => b.addEventListener('click', () => { scanTouched = true; clearInterval(scanTimer); showFinding(Number(b.dataset.finding)); }));

  // ---------- Price estimator ----------
  const calc = document.querySelector<HTMLElement>('[data-calc]');
  if (calc) {
    const monthly = (p: number, apr: number, n: number) => {
      if (apr === 0) return p / n;
      const r = Math.pow(1 + apr, 1 / 12) - 1;
      return (p * r) / (1 - Math.pow(1 + r, -n));
    };
    const totalEl = $('[data-total]', calc);
    let shown = 2250;
    const update = (teeth: number) => {
      const total = teeth * 2250;
      if (reduced) totalEl.textContent = gbp(total);
      else { const o = { v: shown }; gsap.to(o, { v: total, duration: 0.7, ease: 'power3.out', onUpdate: () => (totalEl.textContent = gbp(Math.round(o.v))) }); }
      shown = total;
      $('[data-m12]', calc).textContent = gbp(total / 12, 2);
      $('[data-t12]', calc).textContent = gbp(total);
      for (const n of [36, 60]) {
        const m = Math.round(monthly(total, 0.099, n) * 100) / 100;
        $(`[data-m${n}]`, calc).textContent = gbp(m, 2);
        $(`[data-t${n}]`, calc).textContent = gbp(m * n, 2);
      }
    };
    $('[data-rep]', calc).textContent = gbp(Math.round(monthly(2250, 0.099, 36) * 100) / 100, 2);
    $$<HTMLButtonElement>('[data-n]', calc).forEach((b) => b.addEventListener('click', () => {
      $$('[data-n]', calc).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      update(Number(b.dataset.n));
    }));
    update(1);
  }

  // ---------- Patient stories: previous / next, swipe on touch ----------
  const storyWrap = document.querySelector<HTMLElement>('[data-stories]');
  if (storyWrap) {
    const count = $$('[data-story]', storyWrap).length;
    let cur = 0;
    const show = (i: number) => {
      cur = (i + count) % count;
      $$('[data-story]', storyWrap).forEach((s) => { const on = Number(s.dataset.story) === cur; s.dataset.on = String(on); s.setAttribute('aria-hidden', String(!on)); });
      $$('[data-story-img]', storyWrap).forEach((s) => (s.dataset.on = String(Number(s.dataset.storyImg) === cur)));
      $('[data-story-n]', storyWrap).textContent = String(cur + 1).padStart(2, '0');
    };
    $('[data-prev]', storyWrap).addEventListener('click', () => show(cur - 1));
    $('[data-next]', storyWrap).addEventListener('click', () => show(cur + 1));
    let x0: number | null = null;
    storyWrap.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') x0 = e.clientX; });
    storyWrap.addEventListener('pointerup', (e) => { if (x0 === null) return; const dx = e.clientX - x0; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1)); x0 = null; });
  }

  // ---------- FAQ: only one answer open at a time ----------
  const faqQs = $$<HTMLButtonElement>('[data-faq-q]');
  faqQs.forEach((q) => q.addEventListener('click', () => {
    const opening = q.getAttribute('aria-expanded') !== 'true';
    faqQs.forEach((o) => {
      const on = o === q && opening;
      o.setAttribute('aria-expanded', String(on));
      document.getElementById(o.getAttribute('aria-controls')!)!.dataset.open = String(on);
    });
    setTimeout(() => ScrollTrigger.refresh(), 520);
  }));

  // ---------- Sticky mobile CTA ----------
  const sticky = $('[data-sticky]');
  const heroCta = $('[data-hero-cta]');
  const book = $('#book');
  const vis = new Map<Element, boolean>([[heroCta, true], [book, false]]);
  new IntersectionObserver((es) => {
    es.forEach((e) => vis.set(e.target, e.isIntersecting));
    sticky.classList.toggle('translate-y-[120%]', [...vis.values()].some(Boolean));
  }).observe(heroCta);
  new IntersectionObserver((es) => {
    es.forEach((e) => vis.set(e.target, e.isIntersecting));
    sticky.classList.toggle('translate-y-[120%]', [...vis.values()].some(Boolean));
  }, { threshold: 0.15 }).observe(book);

  // ---------- Counters (static when reduced) ----------
  const fmtCount = (el: HTMLElement, v: number) => {
    const dp = Number(el.dataset.dp || 0);
    el.textContent = v.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  };

  if (reduced) {
    $$('[data-sw]').forEach((w) => (w.style.opacity = '1'));
    $('[data-intro]').remove();
    scanTimer = window.setInterval(() => { if (!scanTouched) showFinding((scanIndex + 1) % findings.length); }, 3500);
    return;
  }

  // ================= MOTION (only when allowed) =================

  // Split headings marked data-anim="words" into masked words
  $$('[data-anim="words"]').forEach((el) => {
    el.innerHTML = el.textContent!.trim().split(/\s+/).map((w) => `<span class="w"><span>${w}</span></span>`).join(' ');
  });

  // Scroll-in reveals
  $$('[data-anim="words"]').forEach((el) => {
    gsap.set(el, { autoAlpha: 1 });
    gsap.from($$('.w > span', el), { yPercent: 110, duration: 1, ease: EASE, stagger: 0.05, scrollTrigger: { trigger: el, start: 'top 85%' } });
  });
  $$('[data-anim="rise"]').forEach((el) => {
    if (el.closest('.screen')?.querySelector('[data-hero-type]')) return; // hero items run in the intro timeline
    gsap.fromTo(el, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 1, ease: EASE, scrollTrigger: { trigger: el, start: 'top 88%' } });
  });
  $$('[data-anim="clip"]').forEach((el) => {
    gsap.fromTo(el, { autoAlpha: 1, clipPath: 'inset(18% 10% 18% 10% round 1.25rem)' }, { clipPath: 'inset(0% 0% 0% 0% round 1.25rem)', duration: 1.3, ease: 'power3.inOut', scrollTrigger: { trigger: el, start: 'top 80%' } });
  });

  // Parallax drift on large photos
  $$('[data-parallax]').forEach((el) => {
    gsap.fromTo(el, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // Intro, then hero entrance
  const heroWords = $$('[data-hero-type] .w > span');
  const cards = $$<HTMLImageElement>('[data-card]');
  const heroRise = $$('.screen [data-anim="rise"]').filter((el) => el.closest('.screen')?.querySelector('[data-hero-type]'));
  gsap.set(heroWords, { yPercent: 110 });
  gsap.set(cards, { scale: 0.4, autoAlpha: 0, rotate: 0 });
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
    .to(cards, { autoAlpha: 1, scale: 1, rotate: (i) => [-4, 5, -8, 9][i] ?? 0, duration: 1, stagger: 0.07, ease: 'back.out(1.6)' }, '<0.25')
    .to(heroRise, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.08 }, '<0.2')
    .add(startShuffle);

  // Hero card stack: the top smile flicks away and slides to the back, every few seconds
  function startShuffle() {
    const order = [...cards];
    const rot = [-4, 5, -8, 9];
    const step = () => {
      const top = order.shift()!;
      order.push(top);
      gsap.timeline()
        .to(top, { xPercent: 70, yPercent: -12, rotate: 18, duration: 0.45, ease: 'power2.in' })
        .add(() => order.forEach((c, i) => (c.style.zIndex = String(order.length - i))))
        .to(top, { xPercent: 0, yPercent: 0, duration: 0.55, ease: 'power3.out' })
        .to(order.map((c) => c), { rotate: (i) => rot[i], duration: 0.6, ease: 'power3.out' }, '<');
    };
    gsap.delayedCall(2.2, function loop() { if (!document.hidden) step(); gsap.delayedCall(2.6, loop); });
  }

  // Moving words: constant marquee that speeds up with scroll velocity
  const mq = $('[data-marquee]');
  const mqTween = gsap.to(mq, { xPercent: -50, duration: 32, ease: 'none', repeat: -1 });
  ScrollTrigger.create({
    onUpdate: (self) => {
      const v = Math.min(Math.abs(self.getVelocity()) / 400, 5);
      gsap.to(mqTween, { timeScale: 1 + v, duration: 0.2, overwrite: true });
      gsap.to(mqTween, { timeScale: 1, duration: 1.2, delay: 0.25, overwrite: false });
    },
  });

  // Statement: words fill in as you scroll
  gsap.fromTo('[data-sw]', { opacity: 0.14 }, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: '[data-scrub]', start: 'top 80%', end: 'bottom 45%', scrub: true } });

  // Counters
  $$('[data-count]').forEach((el) => {
    const to = Number(el.dataset.count);
    const o = { v: 0 };
    fmtCount(el, 0);
    gsap.to(o, { v: to, duration: 1.8, ease: 'power2.out', onUpdate: () => fmtCount(el, o.v), scrollTrigger: { trigger: el, start: 'top 90%' } });
  });

  // "Your cost today" counts down from £270 to £0
  const cd = document.querySelector<HTMLElement>('[data-countdown]');
  if (cd) {
    const o = { v: 270 };
    cd.textContent = '270';
    gsap.to(o, { v: 0, duration: 1.6, ease: 'power2.inOut', onUpdate: () => (cd.textContent = String(Math.round(o.v))), scrollTrigger: { trigger: cd, start: 'top 92%' } });
  }

  // Scan: pins pop in, then cycle while the section is on screen
  const pins = $$('[data-pin]');
  gsap.from(pins, { scale: 0, autoAlpha: 0, duration: 0.6, stagger: 0.15, ease: 'back.out(2)', scrollTrigger: { trigger: '[data-findings]', start: 'top 80%' } });
  ScrollTrigger.create({
    trigger: '[data-findings]', start: 'top bottom', end: 'bottom top',
    onToggle: (self) => {
      clearInterval(scanTimer);
      if (self.isActive && !scanTouched) scanTimer = window.setInterval(() => showFinding((scanIndex + 1) % findings.length), 3200);
    },
  });

  // Journey: the spine draws as you scroll and each dot lights up as you reach it
  const journey = document.querySelector<HTMLElement>('[data-journey]');
  if (journey) {
    gsap.to('[data-spine]', { scaleY: 1, ease: 'none', scrollTrigger: { trigger: journey, start: 'top 60%', end: 'bottom 60%', scrub: true } });
    $$('[data-stage]', journey).forEach((st) => {
      const dot = $('[data-dot]', st);
      ScrollTrigger.create({ trigger: st, start: 'top 60%', onToggle: (s) => { dot.classList.toggle('bg-saffron', s.isActive || s.progress > 0); dot.classList.toggle('ring-saffron', s.isActive || s.progress > 0); } , end: 'max' });
    });
  }

  // Magnetic primary buttons on mouse devices
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('.btn-primary').forEach((b) => {
      const xTo = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'power3.out' });
      const yTo = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'power3.out' });
      b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * 0.18); yTo((e.clientY - r.top - r.height / 2) * 0.3); });
      b.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });
  }

  // Images loading late can change heights; keep triggers accurate
  window.addEventListener('load', () => ScrollTrigger.refresh());
}

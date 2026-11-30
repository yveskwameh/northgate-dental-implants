# Northgate Dental Studio: dental implants landing page

A concept PPC landing page for a fictional private dental clinic in Leeds, built to win free implant consultations from Google Search traffic ("dental implants near me", "dental implants cost"). Designed and built by Yves Kwameh.

## Run it
```
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/
```
Node 22.23.4 or newer (required by Astro 7).

## Deploy on Vercel
Import the repo; Vercel detects Astro. Defaults work:
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm ci` (uses package-lock.json)
- Node.js version: 22.x or newer

## Stack
- Astro 7 and Tailwind CSS v4
- GSAP with ScrollTrigger for scroll motion, Lenis for smooth scrolling (both off when the visitor prefers reduced motion)
- Hugeicons free set, rendered to inline SVG at build time (`src/lib/icons.ts`)
- Fonts self-hosted: Familjen Grotesk and Atkinson Hyperlegible Next
- Photos served from the Unsplash CDN

## Notes
- The booking form is front end only (validation and thank-you state). Connect it to Formspree, Basin or a Vercel function to receive leads.
- Booking events are pushed to `window.dataLayer` (booking_open, booking_step1, booking_submit, booking_day, call_click, faq_topic) for Google Tag Manager.
- The price section has a second layout for comparison at `/?price=b`.

## SEO
- `/` is the clinic page. It carries the full on-page setup a real clinic would get (title, meta description, canonical, Open Graph, Dentist, WebPage and FAQPage JSON-LD), but is set to `noindex, follow`, because the clinic is made up and the page should not compete with real clinics or reach patients. Lighthouse SEO therefore shows "Page is blocked from indexing" there on purpose.
- `/case-study/` is the indexed page: a write-up of the design, build and SEO, with Person, Article and BreadcrumbList JSON-LD, linking to yveskwameh.com.
- `public/robots.txt` allows crawling (so search engines can see the noindex) and points to `public/sitemap.xml`, which lists only the case study.
- Social card images: `public/og.png` and `public/og-case-study.png` (1200 by 630).

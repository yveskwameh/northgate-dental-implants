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

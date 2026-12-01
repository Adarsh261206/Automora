# Automora Tech Solutions

A responsive, single-page portfolio site for Automora Tech Solutions, built with plain HTML, CSS, and JavaScript. The site has no package manager or build step, so the repository can be deployed directly to a static web host.

## Project structure

```text
.
├── index.html                 # Website entry point
├── assets/
│   ├── css/site.css           # Site styles
│   └── js/
│       ├── site.js            # Site interactions and page behavior
│       ├── service-catalog.js # Main services and subservice page content
│       └── content-catalog.js # Project and blog records
├── images/                    # Logos, portfolio images, and team photos
├── google1b644be7599273f.html # Google Search Console verification
├── robots.txt                 # Crawler rules and sitemap location
├── sitemap.xml                # Search engine sitemap
├── vercel.json                # Clean route rewrites
└── README.md
```

Keep `index.html` at the repository root for static hosts that publish the project root. Keep the verification file, `robots.txt`, and `sitemap.xml` at the root so their current public URLs continue to work. Add future styles and browser behavior to `assets/css/` and `assets/js/`; keep images and other static media under `images/` or a dedicated `assets/` subfolder.

## Local preview

Open `index.html` in a browser, or serve the repository root with any static file server. For example, with Python installed:

```sh
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deployment

This is a static site and does not require a build command, install step, or server runtime. For Vercel, connect the repository and publish the repository root. `vercel.json` rewrites clean page paths to `index.html`, so routes such as `/about` and `/services/website-development/business-corporate-website` work on direct visits and refreshes. For Netlify or another static host, configure its equivalent SPA fallback to `index.html`.

The canonical URL, social metadata, sitemap, and robots file currently use `https://www.automoratechsolutions.com/`. Update those values together if the production domain changes.

## External services

- Google Fonts provides the site's typefaces.
- WordPress.com mshots provides live project preview images.
- Portfolio cards link to client websites.

Project and blog records use stable slugs and structured fields in `assets/js/content-catalog.js`, so a future admin panel can use the same content model with an API-backed store. The site itself has no runtime package dependencies.

## Team

- **Adarsh Sharma** — Co-Founder & Technical Architect
- **Saurav Singh** — Co-Founder & Creative Director

## Contact

- Email: contact@automoratech.com
- [WhatsApp](https://wa.me/919876543210)

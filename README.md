# Automora Tech Solutions

A responsive portfolio site for Automora Tech Solutions, built with HTML, CSS, and JavaScript. Vercel Functions provide private content management and GitHub-backed publishing.

## Project structure

```text
.
├── index.html                 # Website entry point
├── assets/
│   ├── css/site.css           # Site styles
│   └── js/
│       ├── site.js            # Site interactions and page behavior
│       ├── service-catalog.js # Main services and subservice page content
│       ├── content-catalog.js # Browser fallback content
│       └── admin.js            # Private content management interface
├── api/                       # Vercel Functions for login and GitHub-backed content
├── lib/admin.js               # Shared production API helpers
├── content/content-catalog.json # Blog and work content source of truth
├── scripts/
│   ├── build.mjs               # Pre-renders metadata and public blog pages
│   └── dev-server.mjs          # Local-only site and admin API
├── images/                    # Logos, portfolio images, and team photos
├── google1b644be7599273f.html # Google Search Console verification
├── robots.txt                 # Crawler rules and sitemap location
├── sitemap.xml                # Search engine sitemap
├── vercel.json                # Clean route rewrites
└── README.md
```

Keep the verification file, `robots.txt`, and `sitemap.xml` at the root so their current public URLs continue to work. Add future styles and browser behavior to `assets/css/` and `assets/js/`; keep images and other static media under `images/` or a dedicated `assets/` subfolder.

## Local preview

Use the built-in local server to test the admin panel and its APIs without Vercel or GitHub. This requires Node.js and has no extra package dependencies. Create a `.env.local` file at the project root:

```dotenv
ADMIN_PASSWORD=choose-a-local-test-password
ADMIN_SESSION_SECRET=paste-a-random-secret-here
```

Generate a local session secret with:

```sh
node -p "require('crypto').randomBytes(32).toString('hex')"
```

Then run `npm run dev` and open `http://localhost:3000/admin`. The local server keeps edits and uploaded images under `.local-data/`, which is gitignored. It never commits to GitHub. Public site pages use the same local content API while you preview them. Do not add GitHub credentials to `.env.local` unless you intentionally want to test the separate Vercel/GitHub integration.

## Deployment

Connect the GitHub repository to Vercel. `vercel.json` sets **Build Command** `npm run build` and **Output Directory** `dist`. The build pre-renders `/work` and each published `/blog/<slug>` page with its SEO metadata, then Vercel deploys the static site and the `api/` serverless functions. `vercel.json` also keeps clean SPA routes working on direct visits and refreshes.

The canonical URL, social metadata, sitemap, and robots file currently use `https://www.automoratechsolutions.com/`. Update those values together if the production domain changes.

## External services

- Google Fonts provides the site's typefaces.
- WordPress.com mshots provides live project preview images.
- Portfolio cards link to client websites.

## Private admin panel

The content editor is not linked from the public navigation. Open `/admin` on the production site. If you want the separate hostname discussed during planning, add `admin.automoratechsolutions.com` as another domain for this same Vercel project; its root opens the admin sign-in. Vercel will show the DNS record to add at your domain provider.

There is no public sign-up. Admin login uses an HttpOnly, Secure, SameSite cookie with an eight-hour session. The serverless API saves `content/content-catalog.json` and uploaded media to the connected GitHub repository using the GitHub Contents API. Those commits trigger Vercel deployments. Drafts are only returned to an authenticated admin; the public content API only returns published records. Blog and work metadata are persisted in the content records, the work listing has its own SEO settings, and the build outputs HTML metadata for public blog pages and `/work`.

The built public site omits drafts. The GitHub content source still contains draft records, so make the repository private if draft copy or unpublished project details must also remain private in GitHub.

### One-time Vercel configuration

In **Vercel → Project → Settings → Environment Variables**, add these variables for **Production only**. Do not put their values in this repository, a source file, or a GitHub Actions file.

| Variable | Value |
| --- | --- |
| `ADMIN_PASSWORD` | A strong, unique password for the admin panel |
| `ADMIN_SESSION_SECRET` | A random secret of at least 32 bytes |
| `GITHUB_TOKEN` | A fine-grained GitHub token limited to this repository with **Contents: Read and write** |
| `GITHUB_OWNER` | `Adarsh261206` |
| `GITHUB_REPO` | `Automora` |
| `GITHUB_BRANCH` | The branch Vercel uses as its Production Branch |

Generate a session secret locally with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, paste the result into Vercel, and discard the terminal output securely. Create the admin password independently and enter it directly in Vercel. After saving the variables, redeploy the Production environment. Preview deployments will not have the Production-only admin credentials or GitHub token.

Vercel Functions are discovered from the project `api/` directory, and Vercel environment variables are available to functions at runtime. See [Vercel Functions](https://vercel.com/docs/functions) and [Vercel Environment Variables](https://vercel.com/docs/environment-variables).

## Team

- **Adarsh Sharma** — Co-Founder & Technical Architect
- **Saurav Singh** — Co-Founder & Creative Director

## Contact

- Email: contact@automoratech.com
- [WhatsApp](https://wa.me/919876543210)

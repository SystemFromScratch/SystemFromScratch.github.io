# SystemFromScratch® Website

Official corporate website repository for SystemFromScratch®.

## About

SystemFromScratch® is the company of Anton Vynohradov, an embedded software engineer who joins
product teams on B2B contracts:

- Embedded firmware, drivers and RTOS
- Bootloaders and OTA updates
- Board bring-up (hardware design with partner engineers)
- MISRA C:2012, tests and CI

## Website

🌐 https://systemfromscratch.com

## Purpose

This repository contains source files, documentation, branding assets, and deployment configuration for the official SystemFromScratch® web presence.

## Technology Stack

- Static HTML / CSS / vanilla JavaScript (no build step)
- GitHub Pages (deployed from `website/` to the `gh-pages` branch by GitHub Actions)
- Served at https://systemfromscratch.com (custom domain set by `cname:` in the deploy workflow)

## Structure

```
website/
├── index.html              Home page (hero, problems, how I help, experience, process, open source, about, contact form)
├── robot.html              SmartManipulator-X case study (layers, signal path, architectures, Doppelstep, learning teaser, evidence)
├── learn.html              Free learning kit: Operator PC, Robot PC and Doppelstep, three levels, key ideas, further reading
├── projects.html           Full portfolio with category filters
├── articles.html           Full list of articles
└── assets/
    ├── css/
    │   ├── style.css       Site-wide styles and tokens
    │   ├── pages.css       Shared page components and robot case study
    │   ├── home.css        Home page: help, experience, process, contact form
    │   └── learn.css       Learn page (learn.html)
    ├── img/
    │   └── robot/          Arm renders (from the BCN3D Moveo CAD), RViz2 and Doppelstep images
    └── js/
        ├── projects.js     Portfolio and article data — edit this to add projects or articles
        ├── libraries.js    Generated: latest library releases and their site.yml (do not edit)
        ├── main.js         Navigation and project rendering
        ├── layers.js       Layer explorer and architecture switch (robot.html)
        └── contact.js      "Request a call" form (backend: contact-worker/)
```

## SEO

- `website/robots.txt` and `website/sitemap.xml` are static; update `<lastmod>` in the sitemap when a page changes and add new pages to it.
- The home page carries Organization / WebSite structured data (JSON-LD) in its `<head>`.
- The cards on `projects.html` and `articles.html` are written into the HTML by
  `node tools/prerender.mjs` (between the `<!-- prerender:... -->` markers), so search engines
  see them without JavaScript. The deploy workflow runs it; run it locally after editing
  `projects.js` and commit the result.
- Internal links to the home page use `/`, which matches the canonical URL. Preview the site
  through the local server task, not by opening the files directly.

## Adding a project

Add an entry to `website/assets/js/projects.js`; it appears on the **Projects** page.
The home page no longer renders project cards from this file: its library
cards are written in `index.html`, so `featured` and `homeSection`
are kept only for a future home page section. `highlights` adds up to three
measured numbers to the card, and `links` accepts `docs`, `manual`, `article`, `repo` and
`demo`. Optionally set `image` to a photo path to replace the built-in illustration.

## Library releases

The version, Stable / Pre-release and description of each library card follow the
library's GitHub releases: on a release the library notifies this repository, the
deploy workflow reads the latest release and the library's `site.yml` at that tag
into `website/assets/js/libraries.js`, and commits it only when something changed.
Labels outside the cards follow too when they carry `data-release="owner/repo"`.
Setup for a library, token and `site.yml` format:
[docs/library-integration.md](docs/library-integration.md); decision:
[ADR-001](docs/adr/ADR-001-library-release-sync.md).

## Adding an article

Add an entry to `window.SFS_ARTICLES` in the same file. Articles appear on the
**Articles** page, newest first in the order of the list. To feature one on the home
page, add a link to the **Open source** section of `index.html`.

## Contact form

The home page form is handled by a Cloudflare Worker: see [contact-worker/README.md](contact-worker/README.md).
Until it is connected, the form opens the visitor's email app.

## Robot case study

The seven layers on `robot.html` are plain HTML: each layer is a
`.layer-tab` button plus a `.layer-panel`, and `layers.js` only switches between them
(without JavaScript every panel is shown). On `robot.html` a panel's `data-img` picks
the arm render and `data-parts` highlights the joints (`motor`), the controller
(`ctrl`) or the ROS 2 PC (`pc`).

The arm renders in `assets/img/robot/arm-*.webp` are made from the robot description
meshes of [SmartManipulator-X](https://github.com/SystemFromScratch/sfs-smartmanipulator-x-robot)
(generated from the BCN3D Moveo CAD, MIT licence) with `tools/render_arm.py`.

## Local preview

In VS Code: **Terminal → Run Build Task** (`Ctrl+Shift+B`) runs **Website: preview**, which
starts a local server and opens http://localhost:8000 in the browser. Stop it with the trash
icon in the terminal panel. Only Python 3 is needed (standard library, no virtualenv).

Without VS Code:

```
python -m http.server -d website 8000
```

## Legal Notice

SystemFromScratch® is a registered trademark.

All website content, branding, and materials are protected under applicable intellectual property laws.

## License

All Rights Reserved.

Unauthorized copying, reproduction, or commercial use is prohibited.

## Contact

📩 contact@systemfromscratch.com
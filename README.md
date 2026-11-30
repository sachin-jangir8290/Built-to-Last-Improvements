# Built to Last Improvements website

Static website (plain HTML, CSS and JavaScript) for Built to Last Improvements, a backyard renovation contractor in Altadena, CA.

- `index.html`, `styles.css`, `script.js`: Home page and the "Plan your backyard" planner
- `pages/`: service pages, Altadena and About
- `assets/`: images, the 3D planner modules (Three.js is self-hosted in `assets/vendor/`) and the service-area map

No build step. Open `index.html` through any static web server.

The site is deployed with GitHub Pages from the `main` branch. All pages carry a `noindex` tag until the real domain goes live; remove it from every page at cutover.

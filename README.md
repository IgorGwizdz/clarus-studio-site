# Clarus Studio website

Static site in English (`/`), Polish (`/pl/`) and Dutch (`/nl/`, home and contact so far).
Netlify builds it from this repository with `python3 build.py` on every change.

## Change a setting
Edit `site.yaml`: domain (`site_url`), email, WhatsApp, booking link, Umami ID. Commit, and the site updates in about a minute.
 
## Add a project  
1. Upload the images to `static/images/` (WebP or JPG, about 1600 px wide).
2. In `content/projects/`, copy `_TEMPLATE.yaml.txt` to `your-project.yaml` and fill it in.
3. Commit. The card on the Work page, the filters and the page `/work/your-project/` appear by themselves, in English and Polish.

## Change texts
- Labels, page titles for Google, questions and prices: `i18n/en.yaml`, `i18n/pl.yaml`, `i18n/nl.yaml`. 
- Page layouts and the English copy: `templates/pages/`.
- Polish versions of Work, Services, About and Privacy: the `replace` list in `i18n/pl.yaml` (English sentence: Polish sentence).

## Build on your own computer (optional)
    pip install -r requirements.txt
    python3 build.py
Open `dist/index.html` through a local server, for example `python3 -m http.server -d dist`.

## One-time setup in Netlify
- Site configuration > Forms: turn on form detection. Then under Forms > Form notifications, add an email notification for the form "contact".
- Domain management: add your own domain when you have it, then change `site_url` in `site.yaml`.

#!/usr/bin/env python3
"""Builds the Clarus Studio website into dist/.

Run:  python3 build.py
Netlify runs this on every push (see netlify.toml). Only needs Jinja2 and PyYAML.

Content lives in:
  site.yaml                 settings (domain, email, WhatsApp, booking link, Umami)
  i18n/<lang>.yaml          labels, SEO texts, questions, Polish page translations
  content/projects/*.yaml   one file per project (card + project page)
  content/concepts.yaml     concept designs on the Work page
  templates/                page and part templates
  static/                   css, js, images, fonts, favicon
"""
import json, os, re, shutil, sys, glob, urllib.request
from datetime import date
from xml.sax.saxutils import escape
import yaml
from jinja2 import Environment, FileSystemLoader, StrictUndefined, Undefined
from markupsafe import Markup

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, 'dist')
LANGS = ['en', 'pl', 'nl']
BLOBS = {  # design-tool image ids -> files in static/images
    '198d971042fc4071fcc87d5d19f3426e': 'images/iq-logo-color.webp',
    '8097534615206fd187d32f3f578dde60': 'images/igor.webp',
    '81d13d4bab29d5d2878d285c41a2ff79': 'images/dunes.webp',
    'a7f55210132bc0de50b2308281c4b0be': 'images/barber-van.webp',
    'f5ccd36f621e614c077e6004aaea4c6e': 'images/lesne-home.webp',
}
PATHS = {'home': '', 'work': 'work/', 'services': 'services/', 'about': 'about/', 'contact': 'contact/', 'privacy': 'privacy/', '404': '404.html'}
WARN = []


def load(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return yaml.safe_load(f)


SITE = load('site.yaml')
SITE_URL = SITE['site_url'].rstrip('/')
I18N = {l: load(f'i18n/{l}.yaml') for l in LANGS}
PROJECTS = sorted((load(p) for p in glob.glob(os.path.join(ROOT, 'content/projects/*.yaml'))), key=lambda p: p.get('order', 99))
CONCEPTS = sorted(load('content/concepts.yaml'), key=lambda c: c.get('order', 99))
VERSION = str(abs(hash(tuple(sorted(os.path.getmtime(f) for f in glob.glob(os.path.join(ROOT, 'static/**/*'), recursive=True)))) % 10**8))

# Which pages exist in which language. Dutch has only home and contact for now.
PAGES = {
    'home': {'en': 'pages/home_en.html', 'pl': 'pages/home_pl.html', 'nl': 'pages/home_nl.html'},
    'contact': {'en': 'pages/contact_en.html', 'pl': 'pages/contact_pl.html', 'nl': 'pages/contact_nl.html'},
    'work': {'en': 'pages/work.html', 'pl': 'pages/work.html'},
    'services': {'en': 'pages/services.html', 'pl': 'pages/services.html'},
    'about': {'en': 'pages/about.html', 'pl': 'pages/about.html'},
    'privacy': {'en': 'pages/privacy.html', 'pl': 'pages/privacy.html'},
    '404': {'en': 'pages/404.html', 'pl': 'pages/404.html'},
}
for p in PROJECTS:
    PAGES['project/' + p['slug']] = {l: 'pages/project.html' for l in ('en', 'pl') if l == 'en' or l in p}
CSS = {'home': 'home', 'contact': 'contact', 'services': 'services', 'about': 'about', '404': 'notfound'}


def path_of(page):
    if page.startswith('project/'):
        return 'work/' + page.split('/', 1)[1] + '/'
    return PATHS[page]


def url(page, lang, absolute=False):
    if lang not in PAGES[page]:
        lang = 'en'  # fall back to English where a translation does not exist yet
    u = '/' + ('' if lang == 'en' else lang + '/') + path_of(page)
    return SITE_URL + u if absolute else u


def deep(d, lang):
    """Localised copy of a content item: language block over shared fields, English as fallback."""
    out = {k: v for k, v in d.items() if k not in LANGS}
    out.update(d.get('en', {}))
    out.update(d.get(lang, {}))
    return out


def img(path):
    return '/' + path.lstrip('/') + '?v=' + VERSION


def build_cards(lang):
    L = I18N[lang]['labels']
    cards = []
    for p in PROJECTS:
        d = deep(p, lang)
        cards.append(dict(title=d['name'], kind=L[d['kind']], tags=d.get('card_tags', ''), text=d.get('card_text', ''),
                          img=img(d['card_image']), alt=d.get('hero_alt', d['name']), bg=d.get('card_bg', '#2A1F1A'),
                          fit=d.get('card_fit', 'cover'), cats=' '.join(d.get('categories', [])),
                          link=url('project/' + p['slug'], lang), concept=False))
    for c in CONCEPTS:
        d = deep(c, lang)
        cards.append(dict(title=d['title'], kind=L['concept'], tags=d.get('tags', ''), text=d.get('text', ''), img=img(d['image']),
                          alt=d.get('alt', ''), bg='#2A1F1A', fit='cover', cats=' '.join(d.get('categories', [])), link='', concept=True))
    for i, c in enumerate(cards):
        c.update(mt='140px' if i % 2 else '0px', hasImg=True, noImg=False, pos='50% 50%',
                 chipBg='rgba(28,21,18,0.8)' if c['concept'] else '#6E35E0', chipFg='#FFFFFF')
    return cards


def pill(on):
    return dict(pressed='true' if on else 'false', bg='#EFE6DC' if on else 'transparent', fg='#1C1512' if on else '#EFE6DC', border='#EFE6DC' if on else '#5A4A40')


def page_context(page, lang):
    T = I18N[lang]
    ctx = dict(lang=lang, page=page, site=SITE, L=T['labels'], email=SITE['email'], mailto='mailto:' + SITE['email'])
    if page.startswith('home'):
        brand = T['home']['brand_default']
        ctx.update(brand=brand, brandUpper=brand.upper(), name='', pos=50, mx=0, my=0, tx=0, ty=0,
                   oldOn='true', newOn='false', oldBg='#EFE6DC', oldFg='#1C1512', newBg='transparent', newFg='#FFFFFF')
    if page == 'contact':
        chips = T['contact']['chips']
        ctx.update(services=[dict(id=k, label=v, **pill(k == 'site')) for k, v in chips], sent=False, notSent=True, failed=False,
                   btn_label=T['contact']['button'], sending_label=T['contact']['sending'], default_services=chips[0][1])
    if page == 'work':
        cards = build_cards(lang)
        F = T['filters']
        ctx.update(shown=cards, filters=[dict(id=k, label=F[k], count=str(len(cards) if k == 'all' else sum(k in c['cats'].split() for c in cards)), **pill(k == 'all'))
                                         for k in ('all', 'web', 'brand', 'concept')])
    if page == 'services':
        ctx.update(faqs=[dict(question=q['q'], answer=q['a'], expanded='true' if i == 0 else 'false', rot='45deg' if i == 0 else '0deg',
                              rows='1fr' if i == 0 else '0fr', op='1' if i == 0 else '0', vis='visible' if i == 0 else 'hidden',
                              visDelay='0s' if i == 0 else '0.5s') for i, q in enumerate(T['faqs'])])
    if page == 'about':
        A = I18N['en']['about']
        markets = T.get('about', {}).get('markets', A['markets'])
        ctx.update(code=lang if lang in A['greetings'] else 'en', swap='sw2',
                   greeting=A['greetings'][lang], market=markets[lang],
                   langs=[dict(id=k, label=A['names'][k], greeting=A['greetings'][k], market=markets[k], **pill(k == lang)) for k in ('en', 'nl', 'pl')])
    if page.startswith('project/'):
        slug = page.split('/', 1)[1]
        i = [p['slug'] for p in PROJECTS].index(slug)
        p = deep(PROJECTS[i], lang)
        nxt = PROJECTS[(i + 1) % len(PROJECTS)]
        alts = p.get('gallery_alt', [])
        p.update(kind_label=T['labels'][p['kind']], plan=T['plans'][p['plan']], next=dict(name=nxt['name'], url=url('project/' + nxt['slug'], lang)),
                 gallery=[dict(g, alt=alts[j] if j < len(alts) else p['name']) for j, g in enumerate(p.get('gallery') or [])])
        ctx['p'] = p
    return ctx


def header_context(page, lang, active):
    T = I18N[lang]['header']
    base = page if page in PAGES else 'home'
    h = dict(home=url('home', lang), contact=url('contact', lang), **{l: url(base if l in PAGES[base] else 'home', l) for l in LANGS})
    return dict(t=T, h=h, u={k: 'underline' if active == k else 'none' for k in ('work', 'services', 'about')},
                cur={k: 'page' if active == k else '' for k in ('work', 'services', 'about', 'contact')},
                lc={l: 'true' if l == lang else '' for l in LANGS}, lcol={l: '#EFE6DC' if l == lang else '#B3A396' for l in LANGS},
                menuExp='false', barHidden='true', barY='-100%', barVis='hidden', visDelay='0.55s', progY='0px')


def seo_head(page, lang, ctx):
    T = I18N[lang]
    key = 'project' if page.startswith('project/') else page
    if key == 'project':
        p = ctx['p']
        title, desc = p.get('title', p['name']) + ' | Clarus Studio', p['intro']
        image = SITE_URL + img(p['hero'])
    else:
        s = T['seo'].get(key) or I18N['en']['seo'][key]
        title, desc = s['title'], s['description']
        image = SITE_URL + '/images/share.png'
    canonical = url(page, lang, True)
    alts = [(l, url(page, l, True)) for l in LANGS if l in PAGES[page]] if page != '404' else []
    tags = [f'<title>{escape(title)}</title>',
            f'<meta name="description" content="{escape(desc, {chr(34): "&quot;"})}">']
    if page == '404':
        tags.append('<meta name="robots" content="noindex">')
    else:
        tags.append(f'<link rel="canonical" href="{canonical}">')
        for l, u in alts:
            tags.append(f'<link rel="alternate" hreflang="{l}" href="{u}">')
        if alts:
            tags.append(f'<link rel="alternate" hreflang="x-default" href="{url(page, "en", True)}">')
    q = lambda s: escape(s, {'"': '&quot;'})
    tags += [f'<meta property="og:type" content="{"article" if key == "project" else "website"}">',
             f'<meta property="og:site_name" content="Clarus Studio">',
             f'<meta property="og:locale" content="{T["locale"]}">',
             f'<meta property="og:title" content="{q(title)}">', f'<meta property="og:description" content="{q(desc)}">',
             f'<meta property="og:url" content="{canonical}">', f'<meta property="og:image" content="{image}">',
             '<meta name="twitter:card" content="summary_large_image">',
             f'<meta name="twitter:title" content="{q(title)}">', f'<meta name="twitter:description" content="{q(desc)}">', f'<meta name="twitter:image" content="{image}">']
    data = None
    if page == 'home':
        data = {'@context': 'https://schema.org', '@type': 'ProfessionalService', 'name': 'Clarus Studio', 'url': SITE_URL + '/',
                'image': SITE_URL + '/images/share.png', 'logo': SITE_URL + '/favicon.svg', 'email': SITE['email'],
                'telephone': '+' + SITE['whatsapp'], 'founder': {'@type': 'Person', 'name': SITE['owner']},
                'address': {'@type': 'PostalAddress', 'addressLocality': SITE['city'], 'addressCountry': SITE['country']},
                'areaServed': ['PL', 'NL', 'BE'], 'knowsLanguage': ['en', 'pl', 'nl'], 'description': desc}
    elif key == 'project':
        data = {'@context': 'https://schema.org', '@type': 'CreativeWork', 'name': ctx['p']['name'], 'description': desc, 'url': canonical,
                'image': image, 'creator': {'@type': 'Organization', 'name': 'Clarus Studio', 'url': SITE_URL + '/'}}
    if data:
        tags.append('<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False) + '</script>')
    return '\n'.join(tags)


def translate(html, lang):
    rep = I18N[lang].get('replace') or {}
    for a in sorted(rep, key=len, reverse=True):
        if a in html:
            html = html.replace(a, rep[a])
    return html


ENV = Environment(loader=FileSystemLoader(os.path.join(ROOT, 'templates')), autoescape=True, undefined=StrictUndefined,
                  trim_blocks=False, keep_trailing_newline=False)


def render(page, lang):
    tmpl_name = PAGES[page][lang]
    key = 'project' if page.startswith('project/') else page
    ctx = page_context(key if key != 'project' else page, lang)
    hdr = header_context(page, lang, {'work': 'work', 'project': 'work', 'services': 'services', 'about': 'about', 'contact': 'contact'}.get(key, 'none'))

    def part(name, **kw):
        c = dict(ctx); c.update(kw)
        if name == 'Header':
            c.update(hdr)
            c['active'] = kw.get('active', c.get('active'))
        if name == 'Footer':
            c.update(t=I18N[lang]['footer'], homeHref=url('home', lang), contactHref=url('contact', lang), showCta=kw.get('show_cta', True))
        if name == 'Loader':
            c.update(show=True)
        return Markup(ENV.get_template(f'parts/{name.lower()}.html').render(**c))

    ctx.update(part=part, url=lambda p, l=None: url(p, l or lang), asset=lambda bid: img(BLOBS[bid]), img=img)
    body = ENV.get_template(tmpl_name).render(**ctx)
    body = re.sub(r'\s(aria-current|aria-disabled|aria-hidden)=""', '', body)
    if lang != 'en' and tmpl_name not in ('pages/home_pl.html', 'pages/home_nl.html', 'pages/contact_pl.html', 'pages/contact_nl.html', 'pages/project.html'):
        body = translate(body, lang)
    for a, b in (I18N[lang].get('replace_all') or {}).items():
        body = body.replace(a, b)
    layout = ENV.get_template('layout.html')
    return layout.render(lang=lang, head=Markup(seo_head(page, lang, ctx)), body=Markup(body), css=CSS.get(key, 'base'),
                         site=SITE, v=VERSION, preload=img('images/dunes.webp') if key == 'home' else None, fonts=FONT_CSS,
                         google_fonts=None if FONTS_OK else 'https://fonts.googleapis.com/css2?' + FONT_FAMILIES + '&display=swap')


def write(rel, html):
    out = os.path.join(DIST, rel)
    if out.endswith('/'):
        out += 'index.html'
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w', encoding='utf-8') as f:
        f.write(html)


# ---- fonts: hosted on the site itself (no visitor requests to Google) ----
FONT_FAMILIES = 'family=Syne:wght@400..800&family=Archivo:wght@300..700&family=Montserrat:wght@400;700;800&family=Bricolage+Grotesque:opsz,wght@12..96,800'
FONT_CSS = '/fonts/fonts.css'


def fetch_fonts():
    """Downloads the fonts once (at build time) into static/fonts. Visitors only ever load them from this site."""
    fdir = os.path.join(ROOT, 'static/fonts')
    css_path = os.path.join(fdir, 'fonts.css')
    if os.path.exists(css_path) and os.path.getsize(css_path) > 200:
        return True
    try:
        req = urllib.request.Request('https://fonts.googleapis.com/css2?' + FONT_FAMILIES + '&display=swap',
                                     headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36'})
        css = urllib.request.urlopen(req, timeout=20).read().decode()
        os.makedirs(fdir, exist_ok=True)
        for i, u in enumerate(sorted(set(re.findall(r'url\((https://[^)]+\.woff2)\)', css)))):
            name = f'f{i}.woff2'
            with open(os.path.join(fdir, name), 'wb') as f:
                f.write(urllib.request.urlopen(u, timeout=20).read())
            css = css.replace(u, '/fonts/' + name)
        with open(css_path, 'w') as f:
            f.write(css)
        return True
    except Exception as e:
        WARN.append('fonts not downloaded (%s); pages load them from Google instead' % e)
        return False


FONTS_OK = False


def main():
    global FONTS_OK
    if os.path.exists(DIST):
        shutil.rmtree(DIST)
    FONTS_OK = fetch_fonts()
    shutil.copytree(os.path.join(ROOT, 'static'), DIST)
    sitemap = []
    for page, langs in PAGES.items():
        for lang in langs:
            html = render(page, lang)
            if page == '404':
                write('404.html' if lang == 'en' else f'{lang}/404.html', html)
                continue
            rel = url(page, lang).lstrip('/')
            write(rel if rel else 'index.html', html)
            sitemap.append((page, lang))
    # sitemap with language alternates
    lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for page, lang in sitemap:
        lines.append(f'<url><loc>{url(page, lang, True)}</loc><lastmod>{date.today().isoformat()}</lastmod>')
        for l in LANGS:
            if l in PAGES[page]:
                lines.append(f'<xhtml:link rel="alternate" hreflang="{l}" href="{url(page, l, True)}"/>')
        lines.append(f'<xhtml:link rel="alternate" hreflang="x-default" href="{url(page, "en", True)}"/></url>')
    lines.append('</urlset>')
    write('sitemap.xml', '\n'.join(lines))
    write('robots.txt', f'User-agent: *\nAllow: /\n\nSitemap: {SITE_URL}/sitemap.xml\n')
    # check: every internal link points to a page that exists
    built = {os.path.relpath(p, DIST) for p in glob.glob(os.path.join(DIST, '**/*'), recursive=True)}
    for f in glob.glob(os.path.join(DIST, '**/*.html'), recursive=True):
        for href in re.findall(r'(?:href|src)="(/[^"#?]*)', open(f, encoding='utf-8').read()):
            t = href.lstrip('/')
            if not (t in built or (t + 'index.html') in built or t == ''):
                WARN.append(f'broken link {href} in {os.path.relpath(f, DIST)}')
    for w in sorted(set(WARN)):
        print('warning:', w)
    print(f'built {len(sitemap)} pages into dist/')
    return 1 if any(w.startswith('broken link') for w in WARN) else 0


if __name__ == '__main__':
    sys.exit(main())

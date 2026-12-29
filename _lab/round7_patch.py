#!/usr/bin/env python3
"""Round 7: rebuild Draft 2/index.html from index.html.bak_round7_start.
Lead-owned integration. Specialists' files are linked in when they exist (re-run after each lands)."""
import json, os, re, subprocess

D = __import__('os').path.dirname(__import__('os').path.dirname(__import__('os').path.abspath(__file__))) + '/'
SRC = D + 'index.html.bak_round7_start'
s = open(SRC, encoding='utf-8').read()
exists = lambda p: os.path.exists(D + p)


def once(old, new, count=1):
    global s
    n = s.count(old)
    assert n == count, f'expected {count} x {old[:70]!r}, found {n}'
    s = s.replace(old, new)


data = json.load(open(D + 'assets/content/data.json', encoding='utf-8'))
CATS = data['categories']
copy = json.load(open(D + 'assets/content/copy.json', encoding='utf-8')) if exists('assets/content/copy.json') else {}
C = lambda *keys, default='': (lambda d: d if isinstance(d, str) else default)(
    __import__('functools').reduce(lambda a, k: a.get(k, {}) if isinstance(a, dict) else {}, keys, copy))
_SHORT = ['Manufacturing', 'Education', 'Entrepreneurship', 'Technology', 'Human Capital', 'Hospitality', 'Investment', 'Organization', 'Founder']
_KNOWN = dict(zip(['manufacturing', 'education', 'entrepreneurship', 'technology', 'human-capital', 'hospitality', 'investment', 'organization', 'founder'], _SHORT))
SHORT = [((copy.get('categories') or {}).get(c['id']) or {}).get('shortName') or _KNOWN.get(c['id']) or c['name'] for c in CATS]

# ---------------------------------------------------------------- 1. brand rename
for old, new in [
    ("shingyan-theme", "sindyan-theme"),
    ("The Shingyan Holding Companies — Master 3D Ecosystem (Draft Two)", "Sindyan Holding"),
    ("Explore the Entire Shingyan Ecosystem", "Explore our companies"),
    ("Shingyan Holding Portal", "Sindyan Holding Portal"),
    ('placeholder="director@shingyan.com"', 'placeholder="you@company.com"'),
    ("Thank you for subscribing to Shingyan Directorate updates.", "Thank you. We will keep you posted."),
    ("© 2026 The Shingyan Holding Companies. All rights reserved.", C('footer', 'legal', default='© 2026 Sindyan Holding. All rights reserved.')),
    ("The Shingyan Holding Companies", "Sindyan Holding"),
    ("Shingyan Holding's", "Sindyan Holding's"),
    ("Shingyan Holding", "Sindyan Holding"),
    ('<div class="brand_name">Shingyan</div>', '<div class="brand_name">Sindyan</div>'),
    ("ctx.fillText('SHINGYAN', 36, 52)", "ctx.fillText('SINDYAN', 36, 52)"),
    ("✦ THE CORPORATE DIRECTORATE // SHINGYAN WEBSITE DESIGN", ""),
]:
    s = s.replace(old, new)
once('<div class="footer_brand_logo_title">SHINGYAN</div>', '<div class="footer_brand_logo_title">SINDYAN HOLDING</div>')
once('<div class="text-xs font-mono font-bold uppercase tracking-wider text-[#0054f9] mt-1">HOLDING COMPANIES</div>', '')
s = s.replace('21 specialized platforms. 5 strategic sectors. One unified corporate holding.',
              C('footer', 'blurb', default='28 platforms in 9 categories, held together for the long term.'))

s = re.sub(r'(id: "sindyanholding",\s*name: "[^"]+",\s*url: ")https://sindyan.org/(")', r'\1https://sindyan.com/\2', s, count=1)
m = re.search(r'\n        // Sectors \(Zero Fluff mechanic\).*?\n        \}\)\(\);\n', s, re.S)   # round-6 sector script: its markup is gone
if m: s = s[:m.start()] + '\n' + s[m.end():]

# ---------------------------------------------------------------- 2. hero heading + category pills (7 sectors)
once('''<h1 class="hero-monumental-headline" id="monumental-title" aria-label="Sindyan Holding">
                        <span class="headline-line">The Shingyan</span>
                        <span class="headline-line"><em>Holding Companies</em></span>
                    </h1>''',
     '''<h1 class="hero-monumental-headline" id="monumental-title" aria-label="Sindyan Holding">
                        <span class="headline-line">Sindyan</span>
                        <span class="headline-line"><em>Holding</em></span>
                    </h1>''')
m = re.search(r'(<nav class="category-tab-bar" id="category-tabs" role="tablist">)(.*?)(</nav>)', s, re.S)
pills = '\n                <button class="cat-pill active" data-cat="0" role="tab"><span class="cat-dot" style="background:var(--ink-soft)"></span><span>All</span></button>'
for i, c in enumerate(CATS):
    pills += f'\n                <button class="cat-pill" data-cat="{i+1}" role="tab"><span class="cat-dot" style="background:var(--sec{i % 9 + 1}-color)"></span><span>{SHORT[i]}</span></button>'
s = s[:m.start(2)] + pills + '\n            ' + s[m.end(2):]
s = re.sub(r'<p class="hero-tagline">.*?</p>',
           '<p class="hero-tagline">' + C('hero', 'subline', default='28 platforms in 9 categories, held together for the long term.') + '</p>', s, count=1, flags=re.S)
once('<span>Twenty-one platforms · one holding</span>', '<span>' + C('hero', 'logoCaption', default='Seven sectors. One holding.') + '</span><small class="hero-drag-hint" data-copy="hero.dragHint">' + C('hero', 'dragHint', default='Drag the logo to turn it') + '</small>')

once('<span>Scroll to descend</span>', '<span>' + C('hero', 'scrollCue', default='Scroll to explore') + '</span>')
s = re.sub(r'<span class="ls_badge">.*?</span>\s*<h2 class="ls_heading">.*?</h2>\s*<p class="ls_desc">.*?</p>\s*<a href="#roots" class="ls_cta"><span>.*?</span>',
           lambda mm: ('<span class="ls_badge">' + C('statement', 'eyebrow', default='Sindyan, the oak') + '</span>\n            <h2 class="ls_heading">'
                       + C('statement', 'title', default='We grow the way an oak grows.') + '</h2>\n            <p class="ls_desc">' + C('statement', 'body') + '</p>\n            '
                       + '<a href="about.html" class="ls_cta"><span>' + C('statement', 'cta', default='Read our story') + '</span>'), s, count=1, flags=re.S)
s = s.replace('<span>' + C('statement', 'cta', default='Read our story') + '</span><span aria-hidden="true">↑</span>', '<span>' + C('statement', 'cta', default='Read our story') + '</span><span aria-hidden="true">→</span>')

# ---------------------------------------------------------------- 3. data: 5 sectors -> 7 categories
pal = [  # royal, editorial: distinct but quiet
    ('#9A7B4F', '154, 123, 79'), ('#2F5D8A', '47, 93, 138'), ('#B4583A', '180, 88, 58'), ('#2C7A7B', '44, 122, 123'),
    ('#3D7A4F', '61, 122, 79'), ('#7A4A6E', '122, 74, 110'), ('#23544A', '35, 84, 74'),
    ('#4F63A8', '79, 99, 168'), ('#8A4747', '138, 71, 71')]
sectors_js = 'const SECTORS = [\n' + ',\n'.join(
    f'            {{ id: {i+1}, key: "{c["id"]}", name: "{c["name"]}", short: "{SHORT[i]}", borderCol: "{pal[i % 9][0]}", rgb: "{pal[i % 9][1]}", hex: "{pal[i % 9][0]}", lightBg: "#F3EFE6", darkBg: "#121C1B", textCol: "{pal[i % 9][0]}" }}'
    for i, c in enumerate(CATS)) + '\n        ];'
m = re.search(r'const SECTORS = \[.*?\n        \];', s, re.S)
s = s[:m.start()] + sectors_js + s[m.end():]
cat_of = {p['id']: i + 1 for i, c in enumerate(CATS) for p in c['platforms']}
# round 10: the hero's array of sites is generated from data.json + copy.json (28 platforms), not the legacy 21-item literal
_a = s.index('const WEBSITES = [')
_b = s.index('\n        ];', _a) + len('\n        ];')
def _ws(p, cid):
    pc = (copy.get('platforms') or {}).get(p['id'], {})
    o = dict(id=p['id'], name=p['name'], url=p['url'], sectorId=cid, domain=p['domain'],
             desc=pc.get('desc') or p['desc'], specialization=pc.get('specialization') or p['specialization'],
             overview=pc.get('overview') or '', capabilities=pc.get('capabilities') or [],
             monogram=p['name'][0].upper(), img=p['img'])
    return '            ' + json.dumps(o, ensure_ascii=False)
s = s[:_a] + 'const WEBSITES = [\n' + ',\n'.join(_ws(p, i + 1) for i, c in enumerate(CATS) for p in c['platforms']) + '\n        ];' + s[_b:]
once('''        WEBSITES.forEach((w, idx) => {
            w.index = idx;''',
     '''        // Round 7: 21 platforms regrouped into 7 categories; the orbit is ordered by category
        const SINDYAN_CATEGORY_OF = ''' + json.dumps(cat_of) + ''';
        WEBSITES.forEach(w => { w.sectorId = SINDYAN_CATEGORY_OF[w.id] || w.sectorId; });
        WEBSITES.sort((a, b) => a.sectorId - b.sectorId);
        WEBSITES.forEach((w, idx) => {
            w.index = idx;''')
# hero pills scroll to the new sector section
once("const secEl = document.getElementById('roots');", "const secEl = document.getElementById('sectors');")
once("const secEl = document.getElementById(`category-${SECTORS.find(s => s.id === catId)?.short.toLowerCase().replace(/[^a-z0-9]/g, '')}`);",
     "const secEl = null; if (window.SindyanSectors) window.SindyanSectors.goTo(catId - 1);")

# footer directory: 7 categories with the same minimal icons as the orbit and the nav
def icon_svg(key, size=18):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'
            f'<path fill-rule="evenodd" d="{data["iconsFilled"][key]}"/></svg>')
a = s.index('<!-- Sector 1: Technology & Digital Solutions -->')
b5 = s.index('<!-- Sector 5: Operations, Ventures & Global Expos -->')
b = s.index('</ul>\n                </div>', b5) + len('</ul>\n                </div>')
cols = ''
for i, c in enumerate(CATS):
    items = ''.join(f'''
                        <li><button type="button" class="footer_dir_link" onclick="openDetailPageById('{p["id"]}')" title="{p["name"]}"><span>{p["name"]}</span><span class="footer_dir_arrow">→</span></button></li>''' for p in c['platforms'])
    cols += f'''<div class="footer_dir_col" data-sector="{c["id"]}">
                    <div class="footer_dir_col_title">{icon_svg(c["icon"])}<span>{SHORT[i]}</span></div>
                    <ul class="footer_dir_list">{items}
                    </ul>
                </div>
                '''
s = s[:a] + cols + s[b:]

# login modal: never wired in the original; rebuilt in the house style and connected to the glass nav (front-end only)
a = s.index('<div class="login-overlay" id="login-modal-overlay">')
b = s.index('<!-- Local Three.js with fallback -->')
s = s[:a] + f'''<div class="login-overlay" id="login-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="slog-title">
        <form class="slog" id="slog-form" autocomplete="on">
            <button type="button" class="slog__close" id="login-close-btn" aria-label="Close">✕</button>
            <img class="slog__mark lg lg--dark" src="assets/brand/sindyan-logo-full.svg" alt="Sindyan Holding" width="154" height="50"><img class="slog__mark lg lg--light" src="assets/brand/sindyan-logo-full-light.svg" alt="" width="154" height="50">
            <h2 class="slog__title" id="slog-title">{C('login', 'title', default='Sign in')}</h2>
            <p class="slog__sub">{C('login', 'sub')}</p>
            <label class="slog__field"><span>{C('login', 'email', default='Email address')}</span><input type="email" name="email" required autocomplete="email" placeholder="you@company.com"></label>
            <label class="slog__field"><span>{C('login', 'password', default='Password')}</span><input type="password" name="password" required autocomplete="current-password" placeholder="••••••••"></label>
            <button type="submit" class="slog__submit">{C('login', 'submit', default='Sign in')}</button>
            <div class="slog__signed" hidden>
                <p class="slog__sub">{C('login', 'signedInAs', default='Signed in as')} <b class="slog__name"></b></p>
                <button type="button" class="slog__submit slog__signout">{C('login', 'signOut', default='Sign out')}</button>
            </div>
        </form>
    </div>

    ''' + s[b:]

# ---------------------------------------------------------------- 4. smoother scroll (one Lenis layer, softer)
once("lerp: 0.085,      // the ONLY smoothing layer", "lerp: 0.058,      // the ONLY smoothing layer (round 7: softer, no per-notch steps)")
once("wheelMultiplier: 1.0,", "wheelMultiplier: 0.82,")

# ---------------------------------------------------------------- 5. hero: the stack becomes the 3D logo with 7 orbiting sector icons
once('''                        buildMasterCardMesh();
                        setupEventListeners();''',
     '''                        buildMasterCardMesh();
                        if (window.SindyanHero3D) {
                            try {
                                hero3d = window.SindyanHero3D.create(THREE, { renderer: renderer, pointer: pointerSmooth, dark: document.documentElement.classList.contains('dark'), reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, appear: 0 });
                                hero3d.group.position.set(0, 42, 8);
                                hero3d.group.scale.setScalar(HERO3D_SCALE);
                                scene.add(hero3d.group);
                                hero3d.setTheme(document.documentElement.classList.contains('dark'));
                            } catch (e) { console.warn('hero3d', e); hero3d = null; }
                        }
                        setupEventListeners();''')
once("const ambient = new THREE.AmbientLight(0xffffff, 1.8);", "const ambient = new THREE.AmbientLight(0xffffff, window.SindyanHero3D ? 0 : 1.8);   // round 7: the logo brings its own light")
once("const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);", "const dirLight = new THREE.DirectionalLight(0xffffff, window.SindyanHero3D ? 0 : 1.0);")
once('        function buildMasterCardMesh() {',
     '''        let hero3d = null;                 // round 7: 3D Sindyan logo + orbiting sector icons
        const HERO3D_SCALE = 0.8;
        function buildMasterCardMesh() {''')
once('''            const deckOpacity = 1 - m;
            const deckScale = 1 - 0.1 * m;''',
     '''            // Round 7: as the cards finish gathering they fold away and the 3D logo takes their place
            const logoIn = hero3d ? appleSmootherstep(0.74, 1.0, g) : 0;
            const deckOpacity = (1 - m) * (hero3d ? 1 - appleSmootherstep(0.74, 0.90, g) : 1);
            const deckScale = (1 - 0.1 * m) * (1 - 0.18 * logoIn);''')
once('''            if (masterMesh) {
                const masterOpacity = appleSmootherstep(0.88, 1.0, g) * (1 - m);''',
     '''            if (hero3d) {
                hero3d.update(time || performance.now(), logoIn, document.documentElement.classList.contains('dark'));
                hero3d.group.visible = logoIn > 0.002;
            }
            if (masterMesh) {
                const masterOpacity = hero3d ? 0 : appleSmootherstep(0.88, 1.0, g) * (1 - m);''')
# longer hold on the logo before the sectors slide up
once("const capOp = ss(0.85, 1.0, sv) * (1 - ss(1.3, 1.6, sv));", "const capOp = ss(0.92, 1.05, sv) * (1 - ss(1.75, 2.0, sv));")
once("if (st.sv < 3.2) {", "if (st.sv < 3.9) {")
once("            Story.update(st);\n", "            Story.update(st);\n            if (window.SindyanSectors) window.SindyanSectors.update();\n")

# ---------------------------------------------------------------- 6. theme toggle: null-safe + event for modules
once("if (document.documentElement.classList.contains('dark')) { document.getElementById('theme-sun-icon').classList.add('hidden'); document.getElementById('theme-moon-icon').classList.remove('hidden'); }",
     "if (document.documentElement.classList.contains('dark')) { document.getElementById('theme-sun-icon')?.classList.add('hidden'); document.getElementById('theme-moon-icon')?.classList.remove('hidden'); }")
s = s.replace('photo-1578328819058-b69f3a3b0f6b', 'photo-1548786811-dd6e453ccca7')   # Bani Jordan: the old photo is now an Unsplash 404 placeholder; Petra's Monastery instead
s = s.replace('<div class="footer_newsletter_title">Subscribe to directorate updates</div>', '<div class="footer_newsletter_title">' + C('footer', 'newsletterLabel', default='Stay in touch') + '</div>')
once('''                document.getElementById('theme-moon-icon').classList.add('hidden');
                document.getElementById('theme-sun-icon').classList.remove('hidden');''',
     '''                document.getElementById('theme-moon-icon')?.classList.add('hidden');
                document.getElementById('theme-sun-icon')?.classList.remove('hidden');''')
once('''                document.getElementById('theme-sun-icon').classList.add('hidden');
                document.getElementById('theme-moon-icon').classList.remove('hidden');''',
     '''                document.getElementById('theme-sun-icon')?.classList.add('hidden');
                document.getElementById('theme-moon-icon')?.classList.remove('hidden');''')
once('''            rebuildHeroCards();
            updateDetailCard(WEBSITES[hoveredIndex]);
        }''',
     '''            rebuildHeroCards();
            updateDetailCard(WEBSITES[hoveredIndex]);
            if (hero3d) hero3d.setTheme(html.classList.contains('dark'));
            window.dispatchEvent(new CustomEvent('sindyan:theme', { detail: { dark: html.classList.contains('dark') } }));
        }''')
once("navbar.classList.toggle('is-dark', lsRect.top + lsRect.height * 0.33 < 52);",
     "const onDark = lsRect.top + lsRect.height * 0.33 < 52;\n                if (navbar) navbar.classList.toggle('is-dark', onDark);\n                if (window.SindyanNav && onDark !== window.__snavDark) { window.__snavDark = onDark; window.SindyanNav.setOnDark(onDark ? true : null); }")

# ---------------------------------------------------------------- 7. royal editorial tokens + seamless sky / ground blends
ROYAL = '''
        /* ================================================================== */
        /* Round 7: royal, editorial: ivory paper, logo green-black ink, brass */
        /* ================================================================== */
        :root { --page: #F7F5F0; --haze: #F7F5F0; --ink: #1E2D2D; --ink-soft: #5E6B69; --card: #FFFFFF; --card-soft: #EFECE4; --line: rgba(30, 45, 45, 0.12); --brass: #1E2D2D; --accent: #1E2D2D; --hero-em: #5E6B69;
            --sec1-color: #9A7B4F; --sec2-color: #2F5D8A; --sec3-color: #B4583A; --sec4-color: #2C7A7B; --sec5-color: #3D7A4F; --sec6-color: #7A4A6E; --sec7-color: #23544A; --sec8-color: #4F63A8; --sec9-color: #8A4747; }
        html.dark { --page: #0B1312; --haze: #0B1312; --ink: #F2EFE8; --ink-soft: #A3ADA9; --card: #121C1B; --card-soft: #182322; --line: rgba(242, 239, 232, 0.12); --brass: #F2EFE8; --accent: #F2EFE8; --hero-em: #A3ADA9;
            --sec1-color: #C8A675; --sec2-color: #7FA7D1; --sec3-color: #DE8A6C; --sec4-color: #6FB7B5; --sec5-color: #7DBB8E; --sec6-color: #C08BB3; --sec7-color: #79B3A3; --sec8-color: #8FA0DB; --sec9-color: #CF8F8F; }
        body { background: var(--page); }
        .hero-section-wrapper { height: 345vh; background: var(--page); }
        /* the sky melts into the ivory page instead of ending on an edge */
        .hero-sticky-viewport { background-image: linear-gradient(180deg, #c6d8eb 0%, #dce7f2 36%, #ecf0f2 66%, #F7F5F0 100%); }
        html.dark .hero-sticky-viewport { background-image: linear-gradient(180deg, #02070d 0%, #07131f 40%, #0a1717 72%, #0B1312 100%); }
        .hero-sticky-viewport::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 26vh; z-index: 2; pointer-events: none; background: linear-gradient(180deg, transparent, var(--page)); }
        .section_zerofluff { --page: #F7F5F0; --card: #FFFFFF; --card-soft: #EFECE4; --ink: #1E2D2D; --ink-soft: #5E6B69; --line: rgba(30, 45, 45, 0.12); --accent: #1E2D2D; background: var(--page) !important; border-radius: 0 !important; box-shadow: none !important; }
        html.dark .section_zerofluff { --page: #0B1312; --card: #121C1B; --card-soft: #182322; --ink: #F2EFE8; --ink-soft: #A3ADA9; --line: rgba(242, 239, 232, 0.12); --accent: #F2EFE8; }
        .section_zerofluff::before { content: ''; position: absolute; left: 0; right: 0; top: -34vh; height: 34vh; pointer-events: none; background: linear-gradient(180deg, color-mix(in srgb, var(--page) 0%, transparent) 0%, color-mix(in srgb, var(--page) 55%, transparent) 50%, var(--page) 100%); }
        /* the mountains rise out of the page: feather the photograph's top edge into the ivory */
        .landscape { background: var(--page); margin-top: -2px; }
        .landscape::before { content: ''; position: absolute; left: 0; right: 0; top: -1px; height: 38vh; z-index: 2; pointer-events: none; background: linear-gradient(180deg, var(--page) 0%, color-mix(in srgb, var(--page) 70%, transparent) 38%, transparent 100%); }
        .hero-monumental-headline { color: var(--ink); }
        .hero-monumental-headline em { color: var(--ink-soft) !important; -webkit-text-fill-color: var(--ink-soft) !important; }
        .cat-pill .cat-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
        .footer_directory_5cols { grid-template-columns: repeat(4, minmax(0, 1fr)) !important; row-gap: 2rem; }
        .login-overlay { z-index: 2000; background: color-mix(in srgb, #0B1312 55%, transparent); }
        .slog { position: relative; width: min(400px, 100%); padding: 2.2rem 2rem 2rem; border-radius: 28px; background: var(--card); color: var(--ink); border: 1px solid var(--line); box-shadow: 0 40px 80px -30px rgba(0,0,0,.45); display: flex; flex-direction: column; gap: 0.9rem; animation: slogIn .5s cubic-bezier(.22,1,.36,1) both; }
        @keyframes slogIn { from { opacity: 0; transform: translateY(14px) scale(.98); } to { opacity: 1; transform: none; } }
        .slog__close { all: unset; position: absolute; top: 1rem; right: 1rem; width: 2rem; height: 2rem; border-radius: 50%; display: grid; place-items: center; cursor: pointer; color: var(--ink-soft); }
        .slog__close:hover { background: var(--card-soft); color: var(--ink); }
        .slog__mark { width: auto; height: 46px; align-self: flex-start; }
        .slog__title { margin: 0.2rem 0 0; font-family: var(--font-display); font-weight: 600; font-size: 1.7rem; letter-spacing: -0.035em; }
        .slog__sub { margin: -0.4rem 0 0.3rem; color: var(--ink-soft); font-size: 0.95rem; line-height: 1.5; }
        .slog__field { display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.78rem; font-weight: 600; color: var(--ink-soft); }
        .slog__field input { font: inherit; font-size: 0.95rem; font-weight: 400; color: var(--ink); padding: 0.75rem 0.9rem; border-radius: 14px; border: 1px solid var(--line); background: var(--page); outline: none; transition: border-color .2s ease, box-shadow .2s ease; }
        .slog__field input:focus { border-color: var(--ink); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ink) 12%, transparent); }
        .slog__submit { all: unset; margin-top: 0.4rem; text-align: center; padding: 0.85rem 1rem; border-radius: 999px; background: var(--ink); color: var(--page); font-weight: 600; cursor: pointer; transition: transform .2s ease, opacity .2s ease; }
        .slog [hidden] { display: none !important; }
        .slog__name { color: var(--ink); }
        .slog__submit:hover { opacity: .9; } .slog__submit:active { transform: scale(.98); }
        .ssx { width: 100vw; margin-left: calc(50% - 50vw); margin-right: 0; }   /* the curve runs edge to edge */
        .ssx h2, .ssx h3, .ssx h4 { color: inherit; }   /* old global heading colours must not leak into the sectors */
        .ssx .ssx-plat-name { color: var(--ssx-box-ink); }
        .ls_cta { color: var(--page); }
        .ls_cta:hover { background: var(--ink); opacity: 0.88; }
'''
j = s.rindex('</style>', 0, s.index('</head>'))
s = s[:j] + ROYAL + '    ' + s[j:]

# ---------------------------------------------------------------- 8. specialists' modules (linked when present)
heads, tails = [], []
for css in ['assets/css/nav.css', 'assets/css/sectors.css']:  # polish.css is appended after the ROYAL block (below)
    if exists(css): heads.append(f'    <link rel="stylesheet" href="{css}">')
for js in ['assets/js/sindyan-hero3d.js']:
    if exists(js): heads.append(f'    <script src="{js}"></script>')
for js in ['assets/js/nav.js', 'assets/js/sectors.js']:
    if exists(js): tails.append(f'    <script src="{js}"></script>')
if heads:
    k = s.index('</head>'); s = s[:k] + '\n'.join(heads) + '\n' + s[k:]

# navbar: the new glass nav replaces the old one (old login button kept hidden so its modal wiring still works)
if exists('assets/partials/nav.html'):
    nav = open(D + 'assets/partials/nav.html', encoding='utf-8').read()
    for i, c in enumerate(CATS):   # final copy: menu subtitles and preview descriptions
        short, brief = C('categories', c['id'], 'short'), C('categories', c['id'], 'brief')
        if short:
            nav = re.sub(r'(href="#sector-' + re.escape(c['id']) + r'" data-idx="\d+" data-short=")[^"]*(".*?<span class="snav__item-sub">)[^<]*', lambda mm: mm.group(1) + short + mm.group(2) + short, nav, count=1, flags=re.S)
        if brief:
            nav = re.sub(r'(<div class="snav__cap(?: is-active)?" data-idx="' + str(i) + r'">.*?<p class="snav__cap-desc"[^>]*>)[^<]*', lambda mm: mm.group(1) + brief, nav, count=1, flags=re.S)
    a = s.index('    <header class="sticky-navbar">'); b = s.index('</header>', a) + len('</header>')
    old = s[a:b]
    keep = re.search(r'<button id="login-open-btn".*?</button>', old, re.S).group(0)
    keep = keep.replace('<button id="login-open-btn"', '<button id="login-open-btn" hidden aria-hidden="true" tabindex="-1" style="display:none"')
    s = s[:a] + nav + '\n    ' + keep + s[b:]

# sectors: the curved horizontal section replaces the old vertical one
if exists('assets/partials/sectors.html'):
    part = open(D + 'assets/partials/sectors.html', encoding='utf-8').read()
    a = s.index('            <!-- Five sectors: sticky icon tabs + one vertical scroll -->')
    b = s.index('        </div>\n    </main>')
    s = s[:a] + part + '\n' + s[b:]

tails.append('''    <script>
        // Any link to a sector (#sector-<id>, #sectors) glides through the pinned curved section instead of jumping into it
        (function () {
            const ids = ''' + json.dumps([c['id'] for c in CATS]) + ''';
            document.addEventListener('click', e => {
                const a = e.target.closest && e.target.closest('a[href^="#sector"]'); if (!a || !window.SindyanSectors) return;
                const h = a.getAttribute('href').slice(1), i = h === 'sectors' ? 0 : ids.indexOf(h.replace('sector-', ''));
                if (i < 0) return;
                e.preventDefault(); e.stopPropagation();
                window.SindyanNav?.closeMenu?.(); window.SindyanNav?.closeSheet?.();
                const ov = document.getElementById('detail-page-overlay');
                if (ov && ov.classList.contains('active') && typeof closeDetailPage === 'function') { closeDetailPage(); setTimeout(() => window.SindyanSectors.goTo(i), 120); return; }
                window.SindyanSectors.goTo(i);
            }, true);
            // arriving from About / CSR with #sectors or #sector-<id>: glide there once the page has settled
            const h = location.hash.slice(1);
            if (h === 'sectors' || h.indexOf('sector-') === 0) {
                const i = h === 'sectors' ? 0 : ids.indexOf(h.replace('sector-', ''));
                history.replaceState(null, '', location.pathname + location.search);
                if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
                window.scrollTo(0, 0);
                if (i >= 0) window.addEventListener('load', () => setTimeout(() => window.SindyanSectors && window.SindyanSectors.goTo(i), 600));
            }
        })();
    </script>''')
tails.append('''    <script>
        // Login: front-end only (no backend yet). Opens from the glass nav; the signed-in name shows in the nav.
        (function () {
            const ov = document.getElementById('login-modal-overlay'), form = document.getElementById('slog-form');
            if (!ov || !form) return;
            const open = () => { ov.classList.add('active'); setTimeout(() => form.querySelector('input')?.focus(), 60); };
            const close = () => ov.classList.remove('active');
            document.getElementById('login-open-btn')?.addEventListener('click', open);
            document.getElementById('login-close-btn')?.addEventListener('click', close);
            ov.addEventListener('click', e => { if (e.target === ov) close(); });
            document.addEventListener('keydown', e => { if (e.key === 'Escape' && ov.classList.contains('active')) close(); });
            const nameFrom = email => { const n = (email.split('@')[0] || '').replace(/[._-]+/g, ' ').trim(); return n ? n.replace(/\\b\\w/g, c => c.toUpperCase()) : 'Guest'; };
            form.addEventListener('submit', e => {
                e.preventDefault();
                const name = nameFrom(form.email.value);
                try { localStorage.setItem('sindyan-user', name); } catch (err) {}
                window.SindyanNav?.setUser(name); close(); form.reset();
            });
            // signed in: the name chip opens an account panel with "Sign out"
            const signed = form.querySelector('.slog__signed'), fields = [...form.querySelectorAll('.slog__field, .slog__submit:not(.slog__signout), .slog__sub:not(.slog__signed .slog__sub)')];
            const showAccount = name => { fields.forEach(f => f.hidden = true); signed.hidden = false; signed.querySelector('.slog__name').textContent = name; ov.classList.add('active'); };
            const showLogin = () => { fields.forEach(f => f.hidden = false); signed.hidden = true; };
            window.addEventListener('sindyan:account', e => showAccount((e.detail && e.detail.name) || window.SindyanNav?.getUser() || ''));
            form.querySelector('.slog__signout').addEventListener('click', () => { try { localStorage.removeItem('sindyan-user'); } catch (err) {} window.SindyanNav?.setUser(null); close(); setTimeout(showLogin, 300); });
            document.getElementById('login-open-btn')?.addEventListener('click', showLogin, true);
            // arriving from About / CSR
            if (location.hash === '#login' || location.hash === '#account') {
                const which = location.hash; history.replaceState(null, '', location.pathname + location.search);
                window.addEventListener('load', () => setTimeout(() => { const u = window.SindyanNav?.getUser(); if (which === '#account' && u) showAccount(u); else open(); }, 500));
            }
        })();
    </script>''')
exec(open(D + '_lab/round8_patch.py', encoding='utf-8').read())
exec(open(D + '_lab/round9_patch.py', encoding='utf-8').read())
exec(open(D + '_lab/round12_patch.py', encoding='utf-8').read())
exec(open(D + '_lab/round13_patch.py', encoding='utf-8').read())
if exists('assets/css/polish.css'):   # spacing / rhythm pass, loads last so it wins
    k = s.index('</head>'); s = s[:k] + '    <link rel="stylesheet" href="assets/css/polish.css">\n' + s[k:]
if exists('assets/brand/favicon.svg'):
    k = s.index('</head>'); s = s[:k] + '    <link rel="icon" type="image/svg+xml" href="assets/brand/favicon.svg">\n' + s[k:]
if exists('assets/css/round8.css'):
    k = s.index('</head>'); s = s[:k] + '    <link rel="stylesheet" href="assets/css/round8.css">\n' + s[k:]
for css in ['assets/css/footer.css', 'assets/css/theme.css', 'assets/css/rtl.css', 'assets/css/navbar.css', 'assets/css/round12.css', 'assets/css/round14.css', 'assets/css/round18.css', 'assets/css/round24.css', 'assets/css/round25.css', 'assets/css/motion.css']:   # round 9: shared footer, then the UI and RTL layers last
    if exists(css):
        k = s.index('</head>'); s = s[:k] + f'    <link rel="stylesheet" href="{css}">\n' + s[k:]
if exists('assets/js/motion.js'):
    tails.append('    <script src="assets/js/motion.js"></script>')
if tails:
    k = s.rindex('</body>'); s = s[:k] + '\n'.join(tails) + '\n' + s[k:]

# copy: fill data-copy="a.b.c" elements from copy.json (build time, no runtime fetch)
if copy:
    s = re.sub(r'(<([a-z0-9]+)[^>]*\bdata-copy="([^"]+)"[^>]*>)(.*?)(</\2>)',
               lambda mm: mm.group(1) + (C(*mm.group(3).split('.')) or mm.group(4)) + mm.group(5), s, flags=re.S)

open(D + 'index.html', 'w', encoding='utf-8').write(s)
print('index.html written', len(s), 'bytes')
pass  # preview sync is done by build-all.sh

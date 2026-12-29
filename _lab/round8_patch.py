# Round 8 additions. Executed by round7_patch.py (exec) just before polish.css / round8.css are linked,
# so it sees and changes the same `s`, `tails`, `once`, `re` names.

# fonts: Bodoni Moda (display) + Hanken Grotesk (text); canvases and CSS alike
s = s.replace('family=Inter+Tight:wght@400;500;600;700&family=Inter:wght@400;500;600;700',
              'family=Inter:opsz,wght@14..32,400..800&family=Instrument+Serif:ital@0;1')   # round 9: Inter + Instrument Serif accent
s = s.replace('"Inter Tight"', '"Inter"').replace("'Inter Tight'", "'Inter'")

# hero: the brand name on one line
once('<span class="headline-line">Sindyan</span>\n                        <span class="headline-line"><em>Holding</em></span>',
     '<span class="headline-line headline-one">Sindyan <em>Holding</em></span>')

# closing statement: out of the landscape, onto its own screen
GAP = '        <div class="ls_gap" aria-hidden="true"></div>\n'
a = s.index('        <div class="ls_statement">'); b = s.index(GAP)
stmt = s[a:b]
s = s[:a] + s[b + len(GAP):]
once('    <section class="landscape" id="landscape">\n',
     '    <section class="statement" id="statement" aria-labelledby="statement-title">\n'
     '        <img class="statement_mark lg lg--dark" src="assets/brand/sindyan-logo-full.svg" alt="" width="184" height="60" loading="lazy" decoding="async"><img class="statement_mark lg lg--light" src="assets/brand/sindyan-logo-full-light.svg" alt="" width="184" height="60" loading="lazy" decoding="async">\n'
     + stmt.replace('<h2 class="ls_heading">', '<h2 class="ls_heading" id="statement-title">')
     + '    </section>\n\n'
     '    <!-- footer: revealed from behind the statement (clip-path wrapper + fixed layer) -->\n'
     '    <section class="landscape" id="landscape">\n        <div class="ls_fixed">\n')
once('    </footer>\n        </div>\n    </section>', '    </footer>\n        </div>\n        </div>\n    </section>')

# platform page: real back buttons, honest labels
once('<span>Back to 3D Orbit</span>', '<span>Back</span>')
once('<div class="detail-view-overlay" id="detail-page-overlay">',
     '<div class="detail-view-overlay" id="detail-page-overlay" data-lenis-prevent role="dialog" aria-modal="true" aria-labelledby="detail-page-title">')
s = s.replace('Revolve the interactive 3D stack or scroll our 5 sectors to discover all 21 companies.',
              'Nine categories, twenty-eight platforms. Head back to see the rest.')
once('<span>← Return to 3D Orbit</span>', '<span>← Back to the sectors</span>')

tails.append(open(D + '_lab/round8_tail.html', encoding='utf-8').read())

# nav turns to glass-on-water as soon as the revealed footer reaches it (the footer is one screen tall now)
once("const onDark = lsRect.top + lsRect.height * 0.33 < 52;", "const onDark = lsRect.top < 44;")

# platform pages use the rewritten copy (copy.json platforms.<id>.desc) instead of the raw data text
_pc = {k: {kk: v[kk] for kk in ('desc', 'specialization', 'overview', 'capabilities') if v.get(kk)} for k, v in (copy.get('platforms') or {}).items() if isinstance(v, dict)}
tails.insert(0, '    <script>window.SINDYAN_PLATFORM_COPY = ' + json.dumps(_pc, ensure_ascii=False).replace('</', '<\\/') + ';</script>')

# platform pages: labels for the arrows, plainer counter, copy-driven footer strings
s = s.replace('<button id="detail-prev-btn" class="control-btn" title="Previous Entity">', '<button id="detail-prev-btn" class="control-btn" title="Previous platform" aria-label="Previous platform">')
s = s.replace('<button id="detail-next-btn" class="control-btn" title="Next Entity">', '<button id="detail-next-btn" class="control-btn" title="Next platform" aria-label="Next platform">')
s = s.replace("of 28 platforms`;", "of 28 platforms`;").replace('#01 of 28 platforms', '01 of 28 platforms')
s = s.replace("`#${site.index + 1 < 10 ? '0' : ''}${site.index + 1} of 28 platforms`", "`${site.index + 1 < 10 ? '0' : ''}${site.index + 1} of 28 platforms`")
s = s.replace('placeholder="Enter corporate email"', 'placeholder="' + C('footer', 'newsletterPlaceholder', default='Your email address') + '"')
s = s.replace('Rooted in stability. Growing together.', C('footer', 'signoff', default='Rooted. Patient. Enduring.'))

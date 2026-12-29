# Round 9 additions. Executed by round7_patch.py (exec) after round8_patch.py; same names (s, tails, once, re, D, exists, C).

# shared footer (same partial as about/csr) replaces the landing-page landscape footer
a = s.index('    <!-- footer: revealed from behind the statement')
b = s.index('    </section>', s.index('<section class="landscape" id="landscape">', a)) + len('    </section>')
s = s[:a] + open(D + 'assets/partials/footer.html', encoding='utf-8').read() + s[b:]
once('<section class="statement" id="statement"', '<section class="statement sfoot-sheet" id="statement"')
# the story loop's photo drift now targets the shared footer's photo
once("lsPhoto = document.querySelector('.ls_photo')", "lsPhoto = document.querySelector('.sfoot__photo')")

# language layer: must run in <head>, before paint (sets dir/lang early)
if exists('assets/js/i18n.js'):
    k = s.index('</head>'); s = s[:k] + '    <script src="assets/js/i18n.js"></script>\n' + s[k:]

tails.append('''    <script src="assets/js/footer.js"></script>
    <script>
        // Round 9: platforms open on their own page (details + the live site), never in an overlay
        (function () {
            const go = id => { location.href = 'platform.html?id=' + encodeURIComponent(id); };
            window.openDetailPage = site => go(site.id);
            window.openDetailPageById = id => go(id);
            const m = location.hash.match(/^#platform-([\\w-]+)$/);
            if (m) location.replace('platform.html?id=' + encodeURIComponent(m[1]));
        })();
    </script>''')

# 3D hero cards speak Arabic on Arabic pages (they are canvases, so i18n.js can't reach them)
AR_ON = "(window.SindyanI18n && window.SindyanI18n.lang === 'ar')"
once('const pillText = sec.name.toUpperCase();',
     "const pillText = " + AR_ON + " ? window.SindyanI18n.t('categories.' + sec.key + '.name') : sec.name.toUpperCase();")
once('ctx.fillText(site.specialization, 86, 642);',
     "ctx.fillText(" + AR_ON + " ? window.SindyanI18n.t('platforms.' + site.id + '.specialization', { fallback: site.specialization }) : site.specialization, 86, 642);")
once('ctx.fillText("Explore", btnX + btnW / 2, btnY + btnH / 2);',
     "ctx.fillText(" + AR_ON + " ? window.SindyanI18n.t('ui.common.explore') : 'Explore', btnX + btnW / 2, btnY + btnH / 2);")
s = s.replace('"Inter", sans-serif\'', '"Inter", "IBM Plex Sans Arabic", sans-serif\'')
tails.append("    <script>window.addEventListener('sindyan:lang', function () { if (typeof rebuildHeroCards === 'function') rebuildHeroCards(); });</script>")

# legacy platform overlay (replaced by platform.html): remove its markup
a = s.index('    <!-- 4. FULL DETAIL PAGE VIEW')
b = s.index('    <!-- 5. LOGIN MODAL -->')
s = s[:a] + s[b:]

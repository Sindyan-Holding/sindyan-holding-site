# Round 13 additions (UX QA fixes in the legacy hero markup). Executed by round7_patch.py after round12_patch.py.
s = s.replace('<span>Login</span>', '<span>Sign in</span>')
once('title="Click a card to open it. Drag to revolve. Scroll to descend."', 'title="Drag the logo to turn it. Scroll to go on."')
s = s.replace('ctx.fillText("@" + site.domain, 86, 622);', 'ctx.fillText(site.domain, 86, 622);')
s = s.replace('if (domEl) domEl.innerText = "@" + site.domain;', 'if (domEl) domEl.innerText = site.domain;')
s = s.replace("sec.name.toUpperCase();", "sec.short.toUpperCase();").replace("'categories.' + sec.key + '.name')", "'categories.' + sec.key + '.shortName')")

# round 14: fewer clouds
once('cloudTile(7, 7, 190, 300, 1800, 460)', 'cloudTile(7, 4, 190, 300, 1800, 460)')
once('cloudTile(23, 5, 300, 460, 1800, 560)', 'cloudTile(23, 3, 300, 460, 1800, 560)')

# round 15: the hero fallback card must not show a count or the old sector list
s = s.replace("ctx.fillText('21', 30, 226);", "ctx.fillText('Oak', 30, 226);")
s = s.replace("ctx.fillText('specialized platforms,', 36, 262);", "ctx.fillText('A group of companies,', 36, 262);")
s = s.replace("ctx.fillText('five strategic sectors.', 36, 286);", "ctx.fillText('rooted and built to grow.', 36, 286);")
s = s.replace("[['Technology & Digital', '5', '--sec1-color'], ['Education & Training', '6', '--sec2-color'], ['E-Commerce & Retail', '2', '--sec3-color'],\n                          ['Community & Impact', '5', '--sec4-color'], ['Operations & Expos', '3', '--sec5-color']]",
              "[['Industry', '', '--sec1-color'], ['Education', '', '--sec2-color'], ['Enterprise', '', '--sec3-color'],\n                          ['Technology', '', '--sec4-color'], ['Investment', '', '--sec5-color']]")

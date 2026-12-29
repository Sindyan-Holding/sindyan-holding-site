# Round 12 additions. Executed by round7_patch.py (exec) after round9_patch.py; same names (s, once, ...).
# Softer, more cloud-like cumulus: more blur, thinner light, a lighter shadow side.
once("x.filter = 'blur(1.6px)'", "x.filter = 'blur(3.6px)'")
once("g.addColorStop(0, 'rgba(255,255,255,0.96)'); g.addColorStop(0.6, 'rgba(255,255,255,0.55)');", "g.addColorStop(0, 'rgba(255,255,255,0.78)'); g.addColorStop(0.6, 'rgba(255,255,255,0.34)');")
once("g.addColorStop(0, 'rgba(112,142,186,0.42)')", "g.addColorStop(0, 'rgba(112,142,196,0.26)')")

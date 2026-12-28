"""Joins the translation files: order.json holds the English texts, xx.txt holds the same lines in each language."""
import json, pathlib, re
here = pathlib.Path(__file__).parent
LANGS = [("he", "עברית"), ("en", "English"), ("ar", "العربية"), ("ru", "Русский"), ("es", "Español"), ("fr", "Français")]
X = ["ar", "ru", "es", "fr"]
fr = lambda s: re.sub(r" ([?!:»])", "\u00a0\\1", s).replace("« ", "«\u00a0")  # French keeps these on the same line
def table(only=None):
    en = json.loads((here / "order.json").read_text())
    cols = [[l for l in (here / f"{x}.txt").read_text().split("\n") if not (l[:1] == "#" and l[1:].isdigit())][:len(en)] for x in X]
    cols[3] = [fr(s) for s in cols[3]]
    assert all(len(c) == len(en) for c in cols)
    pad = lambda e, s: e[:len(e) - len(e.lstrip())] + s.strip() + e[len(e.rstrip()):] if s.strip() else e
    out = {e: [pad(e, c[i]) for c in cols] for i, e in enumerate(en) if e and (only is None or e in only)}
    if only is None:  # the editors also need the names in the effect pack
        import sys
        sys.path.insert(0, str(here.parent / "joltcut" / "src" / "pack"))
        import pack
        for e, v in pack.names().items(): out.setdefault(e, v)
    return out
# picks the saved language, or the first one the device asks for that we have
JS = '''// the start pages write the app into place, and browsers then ignore pointer capture: keep a drag going when the pointer leaves its element
(()=>{const P0=Element.prototype,set=P0.setPointerCapture;if(!set)return;P0.setPointerCapture=function(id){set.call(this,id);if(this.hasPointerCapture(id))return;const T=['pointermove','pointerup','pointercancel'],go=e=>{if(!e.isTrusted||e.pointerId!==id)return;if(e.type!=='pointermove')T.forEach(n=>removeEventListener(n,go,true));if(this.contains(e.target))return;e.stopImmediatePropagation();this.dispatchEvent(new PointerEvent(e.type,e))};T.forEach(n=>addEventListener(n,go,true))}})();
const LANGS=%s,LXI={ar:0,ru:1,es:2,fr:3};
const pickLang=k=>{const ok=x=>LANGS.some(l=>l[0]===x);try{const s=localStorage.getItem(k);if(ok(s))return s}catch(e){}for(const n of navigator.languages||[navigator.language||'']){const c=n.toLowerCase().split('-')[0].replace('iw','he');if(ok(c))return c}return'en'};
const langMenu=(sel,cur,fn)=>{sel.innerHTML=LANGS.map(([k,n])=>`<option value="${k}">${n}</option>`).join('');sel.value=cur;sel.onchange=()=>fn(sel.value)};
''' % json.dumps(LANGS, ensure_ascii=False)
def script(only=None):
    return JS + "const LX=" + json.dumps(table(only), ensure_ascii=False, separators=(",", ":")) + ''';
const isRTL=l=>l==='he'||l==='ar',trL=(l,en)=>{if(l==='en'||l==='he'||!en)return en;const r=LX[en];if(r)return r[LXI[l]];const ar=en.match(/^(.+) ([←↑→↓↔↕])$/);if(ar&&LX[ar[1]])return LX[ar[1]][LXI[l]]+' '+ar[2];return en.includes(' · ')?en.split(' · ').map(x=>trL(l,x)).join(' · '):en};
'''
def headbop():
    out, cur = {}, None
    for l in (here / "headbop.txt").read_text().split("\n"):
        if l.startswith("@"): cur = out[l[1:]] = {}
        elif "=" in l:
            k, v = l.split("=", 1); v = fr(v) if cur is out.get("fr") else v; cur[k] = v.split("|") if k in ("s", "p") else v
    return JS + "const TX=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"

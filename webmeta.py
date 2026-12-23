"""Search-engine and privacy files shared by the three sites. Used by joltcut/build.py and headbop-studio/build.py."""
import json
APPS = {
    "joltcut": dict(name="Joltcut", url="https://joltcut-app.vercel.app/", title="Joltcut: עורך וידאו חינמי בדפדפן",
        desc="עורך וידאו חינמי שרץ בדפדפן, בטלפון ובמחשב: מעברים, אפקטים, חיתוך לפי הקצב, שכבות ועוזר AI. בלי סימן מים ובלי הרשמה."),
    "saycut": dict(name="Saycut", url="https://saycut-app.vercel.app/", title="Saycut: עריכת וידאו בצ׳אט",
        desc="כותבים מה לעשות והסרטון נערך: חיתוך, מוזיקה, אפקטים וטקסט. עורך וידאו חינמי בעברית, בלי הרשמה."),
    "headbop": dict(name="AI Headbop", url="https://ai-headbop-studio.vercel.app/", title="AI Headbop: התמונה שלכם מנענעת את הראש",
        desc="מעלים תמונה, והראש זז בקצב המוזיקה. מורידים כ-GIF או וידאו. חינם, בלי הרשמה, והתמונות נשארות במכשיר."),
}
def head(k, data=True):
    a = APPS[k]
    ld = {"@context": "https://schema.org", "@type": "WebApplication", "name": a["name"], "url": a["url"], "description": a["desc"], "inLanguage": ["he", "en"],
          "applicationCategory": "MultimediaApplication", "operatingSystem": "Any", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "ILS"}}
    return (f'<meta name="description" content="{a["desc"]}"><link rel="canonical" href="{a["url"]}"><meta property="og:title" content="{a["title"]}">'
            f'<meta property="og:description" content="{a["desc"]}"><meta property="og:url" content="{a["url"]}">' + (f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>' if data else '') + '\n')
def splash(k, page, bg, ink, extra=""):
    """The small first page: says what the app is, then swaps in the full page."""
    a = APPS[k]
    return (f'<title>{a["title"]}</title>{extra}<style>body{{margin:0;background:{bg};color:{ink};font:17px/1.5 system-ui;display:grid;place-content:center;justify-items:center;text-align:center;min-height:100vh;padding:20px;box-sizing:border-box}}h1{{margin:0;font-size:34px}}p{{margin:8px 0;max-width:36ch}}</style>'
            f'<body><h1>{a["name"]}</h1><p id="m">{a["desc"]}</p><script>fetch("{page}").then(r=>{{if(!r.ok)throw 0;return r.text()}}).then(t=>{{document.open();document.write(t);document.close()}}).catch(()=>{{document.getElementById("m").textContent="אין חיבור. בדקו את האינטרנט ורעננו."}})</script>\n')
def privacy(k):
    n = APPS[k]["name"]
    return f'''<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>פרטיות · {n}</title><style>body{{font:17px/1.65 system-ui;max-width:640px;margin:auto;padding:28px 20px;color:#1b1b1d;background:#fff}}h1{{font-size:30px}}h2{{font-size:20px;margin:26px 0 4px}}p{{margin:0}}</style>
<h1>מדיניות הפרטיות של {n}</h1>
<h2>הקבצים שלכם</h2><p>התמונות, הסרטונים והשירים שאתם פותחים נשארים במכשיר. העיבוד נעשה בדפדפן, והפרויקטים נשמרים באחסון של הדפדפן. מחיקת נתוני האתר מוחקת גם אותם.</p>
<h2>AI</h2><p>זיהוי פנים והסרת רקע רצים במכשיר. אם בחרתם להזין מפתח של Gemini או OpenAI, הבקשות שלכם, ובכתוביות אוטומטיות גם השמע, נשלחים ישירות לספק שבחרתם. המפתח נשמר רק בדפדפן שלכם.</p>
<h2>מה אנחנו לא עושים</h2><p>אין חשבונות, אין עוגיות מעקב, ואיננו אוספים או מוכרים מידע אישי.</p>
<h2>שירותים שמגישים את האתר</h2><p>הדפים מוגשים דרך Vercel ו-jsDelivr, והגופנים דרך Google Fonts. כמו בכל אתר, השרתים האלה רואים את כתובת ה-IP שלכם.</p>
<p style="margin-top:26px"><a href="./">חזרה ל-{n}</a></p>
'''
def write(k, site):
    u = APPS[k]["url"]
    (site / "privacy.html").write_text(privacy(k))
    (site / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {u}sitemap.xml\n")
    (site / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{u}</loc></url><url><loc>{u}privacy.html</loc></url></urlset>\n')

"""Search-engine and privacy files shared by the three sites. Used by joltcut/build.py and headbop-studio/build.py."""
import json
# Where the live sites get the on-device AI models (rewritten from /ml/...). The repository must stay under 50 MB, the CDN's limit.
ML = {"selfie": "https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/", "face": "https://cdn.jsdelivr.net/npm/@mediapipe/face_detection@0.4.1646425229/", "pose": "https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/"}
APPS = {
    "wishpop": dict(name="Wishpop", url="https://wishpop-studio.vercel.app/", title="Wishpop: כותבים, ומקבלים תמונה",
        desc="כותבים כמה מילים ומקבלים ארבע תמונות: סצנות, לוגואים ודוגמאות. מחולל תמונות חינמי בעברית, בלי הרשמה."),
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
PRIV = {
 "he": ["מדיניות הפרטיות של {n}", "הקבצים שלכם", "התמונות, הסרטונים והשירים שאתם פותחים נשארים במכשיר. העיבוד נעשה בדפדפן, והפרויקטים נשמרים באחסון של הדפדפן. מחיקת נתוני האתר מוחקת גם אותם.", "AI", "זיהוי פנים והסרת רקע רצים במכשיר. אם בחרתם להזין מפתח של Gemini או OpenAI, הבקשות שלכם, ובכתוביות אוטומטיות גם השמע, נשלחים ישירות לספק שבחרתם. המפתח נשמר רק בדפדפן שלכם.", "מה אנחנו לא עושים", "אין חשבונות, אין עוגיות מעקב, ואיננו אוספים או מוכרים מידע אישי.", "שירותים שמגישים את האתר", "הדפים מוגשים דרך Vercel ו-jsDelivr, והגופנים דרך Google Fonts. כמו בכל אתר, השרתים האלה רואים את כתובת ה-IP שלכם.", "חזרה ל-{n}"],
 "en": ["{n} privacy policy", "Your files", "The photos, videos and songs you open stay on your device. Processing happens in the browser, and projects are kept in the browser's storage. Clearing the site's data deletes them too.", "AI", "Face finding and background removal run on your device. If you choose to enter a Gemini or OpenAI key, your requests, and for automatic captions the sound, go straight to that provider. The key is kept only in your browser.", "What we don't do", "No accounts, no tracking cookies, and we do not collect or sell personal data.", "Services that deliver the site", "Pages are served through Vercel and jsDelivr, and fonts through Google Fonts. As on any site, those servers see your IP address.", "Back to {n}"],
 "ar": ["سياسة خصوصية {n}", "ملفاتك", "الصور والمقاطع والأغاني التي تفتحها تبقى على جهازك. تتم المعالجة في المتصفح وتُحفظ المشاريع في تخزينه. حذف بيانات الموقع يحذفها أيضاً.", "الذكاء الاصطناعي", "كشف الوجه وإزالة الخلفية يعملان على جهازك. إذا أدخلت مفتاح Gemini أو OpenAI فإن طلباتك، والصوت في الترجمة التلقائية، تذهب مباشرة إلى المزود. المفتاح يبقى في متصفحك فقط.", "ما لا نفعله", "لا حسابات ولا ملفات تتبع، ولا نجمع أو نبيع بيانات شخصية.", "الخدمات التي تقدم الموقع", "تُقدَّم الصفحات عبر Vercel وjsDelivr والخطوط عبر Google Fonts. وكأي موقع، ترى هذه الخوادم عنوان IP الخاص بك.", "العودة إلى {n}"],
 "ru": ["Политика конфиденциальности {n}", "Ваши файлы", "Фото, видео и песни, которые вы открываете, остаются на устройстве. Обработка идёт в браузере, проекты хранятся в его памяти. Очистка данных сайта удалит и их.", "ИИ", "Поиск лица и удаление фона работают на устройстве. Если вы введёте ключ Gemini или OpenAI, запросы, а для автосубтитров и звук, уйдут напрямую этому сервису. Ключ хранится только в вашем браузере.", "Чего мы не делаем", "Нет аккаунтов и следящих cookie, мы не собираем и не продаём личные данные.", "Сервисы, которые отдают сайт", "Страницы идут через Vercel и jsDelivr, шрифты через Google Fonts. Как и на любом сайте, эти серверы видят ваш IP-адрес.", "Назад в {n}"],
 "es": ["Política de privacidad de {n}", "Tus archivos", "Las fotos, vídeos y canciones que abres se quedan en tu dispositivo. Todo se procesa en el navegador y los proyectos se guardan en su almacenamiento. Si borras los datos del sitio, también se borran.", "IA", "La detección de caras y quitar el fondo funcionan en tu dispositivo. Si introduces una clave de Gemini u OpenAI, tus peticiones, y en los subtítulos automáticos el sonido, van directas a ese proveedor. La clave se guarda solo en tu navegador.", "Lo que no hacemos", "Sin cuentas ni cookies de seguimiento, y no recopilamos ni vendemos datos personales.", "Servicios que sirven la web", "Las páginas llegan por Vercel y jsDelivr, y las fuentes por Google Fonts. Como en cualquier web, esos servidores ven tu dirección IP.", "Volver a {n}"],
 "fr": ["Politique de confidentialité de {n}", "Vos fichiers", "Les photos, vidéos et chansons que vous ouvrez restent sur votre appareil. Tout est traité dans le navigateur et les projets sont gardés dans son stockage. Effacer les données du site les supprime aussi.", "IA", "La détection du visage et le retrait du fond tournent sur votre appareil. Si vous entrez une clé Gemini ou OpenAI, vos demandes, et le son pour les sous-titres automatiques, vont directement à ce fournisseur. La clé reste dans votre navigateur.", "Ce que nous ne faisons pas", "Pas de comptes, pas de cookies de suivi, et nous ne collectons ni ne vendons de données personnelles.", "Services qui livrent le site", "Les pages passent par Vercel et jsDelivr, les polices par Google Fonts. Comme sur tout site, ces serveurs voient votre adresse IP.", "Retour à {n}"],
}
RIGHTS = {
 "he": [
  "שימוש וזכויות",
  "מה שאתם יוצרים שייך לכם, ואתם אחראים להשתמש רק בתמונות, בסרטונים ובשירים שיש לכם זכות להשתמש בהם. השירות ניתן כמו שהוא, בלי אחריות. {n} הוא פרויקט עצמאי ואינו קשור לחברות או לאפליקציות אחרות.",
  "מה יש בפנים",
  "המוזיקה, הצלילים, האפקטים והאיורים נוצרו עבור האפליקציות האלה, והאיורים נוצרו בעזרת AI. רכיבים פתוחים: MediaPipe של Google (Apache 2.0), mp4-muxer של Vanilagy (MIT), והגופנים מ-Google Fonts, כולל Noto Color Emoji (SIL Open Font License)."
 ],
 "en": [
  "Use and rights",
  "What you make is yours, and you are responsible for using only pictures, videos and songs you have the right to use. The service is provided as is, with no warranty. {n} is an independent project and is not connected to any other company or app.",
  "What is inside",
  "The music, sounds, effects and artwork were made for these apps, and the artwork was made with AI. Open components: MediaPipe by Google (Apache 2.0), mp4-muxer by Vanilagy (MIT), and fonts from Google Fonts, including Noto Color Emoji (SIL Open Font License)."
 ],
 "ar": [
  "الاستخدام والحقوق",
  "ما تصنعه ملك لك، وأنت مسؤول عن استخدام صور ومقاطع وأغانٍ لديك حق استخدامها فقط. تُقدَّم الخدمة كما هي وبلا ضمان. {n} مشروع مستقل ولا يرتبط بأي شركة أو تطبيق آخر.",
  "ما بداخله",
  "الموسيقى والأصوات والمؤثرات والرسوم صُنعت لهذه التطبيقات، والرسوم صُنعت بمساعدة الذكاء الاصطناعي. مكونات مفتوحة: MediaPipe من Google (Apache 2.0)، وmp4-muxer من Vanilagy (MIT)، وخطوط Google Fonts ومنها Noto Color Emoji (SIL Open Font License)."
 ],
 "ru": [
  "Использование и права",
  "То, что вы создаёте, принадлежит вам, и вы отвечаете за то, чтобы использовать только те картинки, видео и песни, на которые у вас есть права. Сервис предоставляется как есть, без гарантий. {n} — независимый проект, не связанный с другими компаниями и приложениями.",
  "Что внутри",
  "Музыка, звуки, эффекты и иллюстрации созданы для этих приложений, иллюстрации сделаны с помощью ИИ. Открытые компоненты: MediaPipe от Google (Apache 2.0), mp4-muxer от Vanilagy (MIT) и шрифты Google Fonts, включая Noto Color Emoji (SIL Open Font License)."
 ],
 "es": [
  "Uso y derechos",
  "Lo que creas es tuyo, y eres responsable de usar solo imágenes, vídeos y canciones que tengas derecho a usar. El servicio se ofrece tal cual, sin garantía. {n} es un proyecto independiente, sin relación con otras empresas o apps.",
  "Qué hay dentro",
  "La música, los sonidos, los efectos y las ilustraciones se hicieron para estas apps, y las ilustraciones se crearon con IA. Componentes abiertos: MediaPipe de Google (Apache 2.0), mp4-muxer de Vanilagy (MIT) y fuentes de Google Fonts, incluida Noto Color Emoji (SIL Open Font License)."
 ],
 "fr": [
  "Utilisation et droits",
  "Ce que vous créez vous appartient, et vous devez n’utiliser que des images, vidéos et chansons que vous avez le droit d’utiliser. Le service est fourni tel quel, sans garantie. {n} est un projet indépendant, sans lien avec d’autres entreprises ou applications.",
  "Ce qu’il y a dedans",
  "La musique, les sons, les effets et les illustrations ont été faits pour ces applications, les illustrations avec l’aide de l’IA. Composants ouverts : MediaPipe de Google (Apache 2.0), mp4-muxer de Vanilagy (MIT) et des polices Google Fonts, dont Noto Color Emoji (SIL Open Font License)."
 ]
}
for _l, _r in RIGHTS.items():  # goes before the last line, which is the link back
    PRIV[_l][-1:-1] = _r
WEB = {
 "he": " ב-Wishpop, מילים שהאפליקציה לא מכירה נשלחות לחיפוש בוויקיפדיה, וצילומים חופשיים נטענים מוויקישיתוף.",
 "en": " In Wishpop, words the app does not know are sent to Wikipedia's search, and free photos load from Wikimedia Commons.",
 "ar": " في Wishpop تُرسل الكلمات غير المعروفة إلى بحث ويكيبيديا، وتُحمَّل الصور الحرة من ويكيميديا كومنز.",
 "ru": " В Wishpop незнакомые слова отправляются в поиск Википедии, а свободные фото загружаются с Викисклада.",
 "es": " En Wishpop, las palabras desconocidas se envían al buscador de Wikipedia y las fotos libres se cargan de Wikimedia Commons.",
 "fr": " Dans Wishpop, les mots inconnus sont envoyés à la recherche de Wikipédia et les photos libres viennent de Wikimedia Commons."
}
def privacy(k):
    from lang import build as lang
    n = APPS[k]["name"]
    P = {l: [x + WEB[l] if i == 4 and k == "wishpop" else x for i, x in enumerate(v)] for l, v in PRIV.items()}
    h = P["he"]
    body = "".join(f"<{t} data-i={i}>{h[i].replace('{n}', n)}</{t}>" for i, t in enumerate(["h1"] + ["h2", "p"] * 6))
    key = {"headbop": "hb.lang", "wishpop": "wp.lang"}.get(k, "jc.lang")
    return f'''<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{n}</title><style>body{{font:17px/1.65 system-ui;max-width:640px;margin:auto;padding:28px 20px;color:#1b1b1d;background:#fff}}h1{{font-size:30px;line-height:1.2}}h2{{font-size:20px;margin:26px 0 4px}}p{{margin:0}}select{{font:16px system-ui;min-height:44px;padding:0 10px}}a{{display:inline-block;margin-top:26px}}</style>
<select id="lang" aria-label="Language"></select>{body}<a href="./" data-i=13>{h[13].replace("{n}", n)}</a>
<script>{lang.JS}const X={json.dumps(P, ensure_ascii=False)},K="{key}",go=l=>{{document.documentElement.lang=l;document.documentElement.dir=l==="he"||l==="ar"?"rtl":"ltr";document.querySelectorAll("[data-i]").forEach(e=>e.textContent=X[l][e.dataset.i].replace("{{n}}","{n}"))}};let L=pickLang(K);go(L);langMenu(document.getElementById("lang"),L,l=>{{try{{localStorage.setItem(K,l)}}catch(e){{}}go(l)}})</script>
'''
def write(k, site):
    u = APPS[k]["url"]
    (site / "privacy.html").write_text(privacy(k))
    (site / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {u}sitemap.xml\n")
    (site / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{u}</loc></url><url><loc>{u}privacy.html</loc></url></urlset>\n')

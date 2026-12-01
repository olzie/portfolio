// Writes the readable text into the HTML and makes the Ukrainian and Russian pages. Run after changing texts: node tools/build.mjs
//   index.html      case list, tenders and skills written in (English); canonical, hreflang, JSON-LD
//   ua/index.html   the same page in Ukrainian at itsolga.com/ua/ (texts from js/i18n.js)
//   ru/index.html   the same page in Russian at itsolga.com/ru/: reachable by link and by the switch, kept out of search
//                   (noindex, not in the sitemap or hreflang), as Olga chose
//   sitemap.xml, robots.txt, llms.txt
// index.html is both the source and the result: only the parts between <!--bake:…--> markers and the <!--seo-->
// block are rewritten, so running it twice changes nothing.
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const rd = f => fs.readFileSync(path.join(root, f), "utf8");
const wr = (f, s) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), s); };
const SITE = "https://itsolga.com/";

// load the site's data files the way the browser would, with just enough of a browser around them
const doc = { currentScript: null, documentElement: { dataset: {}, lang: "" }, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null };
const ctx = vm.createContext({ document: doc, localStorage: { getItem: () => null, setItem() {} }, navigator: { language: "en" }, location: { search: "" }, URL, URLSearchParams, Event: class { constructor(t) { this.type = t; } }, dispatchEvent() {}, addEventListener() {} });
ctx.window = ctx;
for (const f of ["js/i18n.js", "js/cases.js", "js/bake.js"]) vm.runInContext(rd(f), ctx, { filename: f });
const { I18N, BAKE } = ctx;
const data = { cases: ctx.CASES, tenders: ctx.CASES_TENDERS, small: ctx.CASES_SMALL_ORDER };
// skills live inside js/skills.js: take the SK object literal out of it
const sks = rd("js/skills.js"), a = sks.indexOf("const SK = {") + "const SK = ".length;
let depth = 0, b = a;
for (; b < sks.length; b++) { if (sks[b] === "{") depth++; else if (sks[b] === "}" && --depth === 0) break; }
const SK = vm.runInNewContext("(" + sks.slice(a, b + 1) + ")");

const META = {
  en: { url: SITE, locale: "en_US",
        title: "Olga Akimova — Senior SMM Specialist",
        desc: "Olga Akimova — Senior SMM Specialist with 6+ years across the U.S., Europe, LATAM, Asia, Africa and the UAE, including 2+ years in iGaming. Social strategy, content, community, growth and AI content.",
        og: "Senior SMM Specialist. 6+ years, 2+ in iGaming. Launches from zero, organic growth, AI content." },
  uk: { url: SITE + "ua/", locale: "uk_UA",
        title: "Ольга Акімова — Senior SMM Specialist",
        desc: "Ольга Акімова — Senior SMM Specialist, 6+ років у соцмережах для США, Європи, LATAM, Азії, Африки та ОАЕ, з них 2+ роки в iGaming. SMM-стратегія, контент, ком'юніті, ріст і AI-контент.",
        og: "Senior SMM Specialist. 6+ років, 2+ в iGaming. Запуски з нуля, органічний ріст, AI-контент." },
  ru: { url: SITE + "ru/", locale: "ru_RU",
        title: "Ольга Акимова — Senior SMM Specialist",
        desc: "Ольга Акимова — Senior SMM Specialist, 6+ лет в соцсетях для США, Европы, LATAM, Азии, Африки и ОАЭ, из них 2+ года в iGaming. SMM-стратегия, контент, комьюнити, рост и AI-контент.",
        og: "Senior SMM Specialist. 6+ лет, 2+ в iGaming. Запуски с нуля, органический рост, AI-контент." }
};
const ldjson = lang => JSON.stringify({
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  url: META[lang].url, inLanguage: lang === "uk" ? "uk" : "en", name: META[lang].title, description: META[lang].desc,
  mainEntity: {
    "@type": "Person", "@id": SITE + "#olga",
    name: lang === "uk" ? "Ольга Акімова" : "Olga Akimova", alternateName: ["Olha Akimova", "Olga Akimova", "Ольга Акімова"],
    jobTitle: "Senior SMM Specialist", url: SITE, image: SITE + "assets/og.jpg", email: "mailto:hello@itsolga.com",
    sameAs: ["https://www.linkedin.com/in/olha-akimova", "https://t.me/itsolz"],
    knowsAbout: SK.en.map(s => s[0]).concat(["Social media marketing", "iGaming marketing", "Community management", "AI content production"]),
    knowsLanguage: ["en", "uk"]
  }
});
// Only the site's own script files may run. The site has no inline scripts (the JSON-LD block is data, not code), so
// nothing of ours is affected; what it stops is script that something along the way pastes into the page, like
// Cloudflare's bot-detection snippet, which the free plan keeps adding even with Bot Fight Mode off.
const CSP = "script-src 'self'; object-src 'none'; base-uri 'self'";
const seo = lang => lang === "ru" ? `<!--seo-->
  <meta http-equiv="Content-Security-Policy" content="${CSP}">
  <meta name="robots" content="noindex, follow">
  <!--/seo-->` : `<!--seo-->
  <meta http-equiv="Content-Security-Policy" content="${CSP}">
  <link rel="canonical" href="${META[lang].url}">
  <link rel="alternate" hreflang="en" href="${SITE}">
  <link rel="alternate" hreflang="uk" href="${SITE}ua/">
  <link rel="alternate" hreflang="x-default" href="${SITE}">
  <script type="application/ld+json">${ldjson(lang)}</script>
  <!--/seo-->`;

function bakeAll(html, lang) {
  html = BAKE.put(html, "cases", BAKE.cases(data, lang));
  html = BAKE.put(html, "tenders", BAKE.tenders(data, lang));
  html = BAKE.put(html, "skills", BAKE.skills(SK, lang));
  return html.replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, seo(lang));
}

// every element with data-i18n="key" gets the Ukrainian text (matching nested tags of the same name)
function translate(html, dict) {
  const open = /<([a-z0-9]+)\b[^>]*\sdata-i18n="([^"]+)"[^>]*>/gi;
  let out = "", pos = 0, m;
  while ((m = open.exec(html))) {
    const tag = m[1].toLowerCase(), start = m.index + m[0].length;
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi"); re.lastIndex = start;
    let d = 1, mm, end = -1;
    while ((mm = re.exec(html))) { if (mm[1]) { if (--d === 0) { end = mm.index; break; } } else if (!mm[0].endsWith("/>")) d++; }
    if (end < 0 || typeof dict[m[2]] !== "string") continue;
    out += html.slice(pos, start) + dict[m[2]];
    pos = end; open.lastIndex = end;
  }
  return out + html.slice(pos);
}

// minified copies of the scripts and the stylesheet (the pages load these; edit the plain files, never the .min ones).
// cases.js stays as it is: the admin page writes it. Saves ~19 KB of JavaScript over the network.
const MIN = ["i18n", "main", "cases-ui", "skills", "contact", "scroll"];
const esb = (...args) => execFileSync("npx", ["--yes", "esbuild@0.24.2", ...args, "--minify", "--log-level=error"], { cwd: root, stdio: ["ignore", "inherit", "inherit"] });
for (const n of MIN) esb(`js/${n}.js`, `--outfile=js/${n}.min.js`);
esb("css/style.css", "--outfile=css/style.min.css");
const useMin = html => html
  .replace(new RegExp(`(js/(?:${MIN.join("|")}))(?:\\.min)?\\.js\\?v=`, "g"), "$1.min.js?v=")
  .replace(/css\/style(?:\.min)?\.css\?v=/g, "css/style.min.css?v=");

// index.html (English) in place
let en = rd("index.html");
if (!en.includes("<!--seo-->")) en = en.replace(/(\n  <link rel="icon")/, "\n  <!--seo--><!--/seo-->$1");
for (const [sel, name] of [['<ol class="clist" id="clist">', "cases"], ['<div class="also__track" id="alsoTrack">', "tenders"], ['<div class="sk-track">', "skills"]])
  if (!en.includes(`<!--bake:${name}-->`)) en = en.replace(sel, `${sel}<!--bake:${name}--><!--/bake:${name}-->`);
en = useMin(bakeAll(en, "en"));
wr("index.html", en);

// ua/index.html and ru/index.html: same page, texts in that language, paths one folder up
function localPage(lang, dir) {
  const D = I18N[lang], M = META[lang];
  let h = translate(en, D)
    .replace(/aria-label="[^"]*" data-i18n-label="([^"]+)"/g, (m, k) => typeof D[k] === "string" ? `aria-label="${D[k].replace(/<[^>]+>/g, "")}" data-i18n-label="${k}"` : m);
  h = h.replace('<html lang="en"', `<html lang="${lang}" data-page="${lang}"`)
    .replace(/(=")((?:assets|css|js|vendor)\/)/g, "$1../$2")
    .replace(/<title>[^<]*<\/title>/, `<title>${M.title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${M.desc}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${M.title}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${M.og}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${M.url}`)
    .replace(/(<meta property="og:image:alt" content=")[^"]*/, `$1${M.title}`);
  if (!/og:locale/.test(h)) h = h.replace(/(\n  <meta property="og:url")/, `\n  <meta property="og:locale" content="${M.locale}">$1`);
  wr(dir + "/index.html", bakeAll(h, lang));
}
localPage("uk", "ua");
localPage("ru", "ru");

const today = new Date().toISOString().slice(0, 10);
wr("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[SITE, SITE + "ua/"].map(u => `  <url>
    <loc>${u}</loc>
    <lastmod>${today}</lastmod>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE}"/>
    <xhtml:link rel="alternate" hreflang="uk" href="${SITE}ua/"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}"/>
  </url>`).join("\n")}
</urlset>
`);
wr("robots.txt", `User-agent: *
Allow: /
Disallow: /tools/

Sitemap: ${SITE}sitemap.xml
`);
const p = s => String(s).replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const E = I18N.en;
wr("llms.txt", `# Olga Akimova — Senior SMM Specialist

> ${META.en.desc}

Site: ${SITE} (Ukrainian: ${SITE}ua/)
Email: hello@itsolga.com · LinkedIn: https://www.linkedin.com/in/olha-akimova · Telegram: https://t.me/itsolz · Book a call: https://cal.com/olga-akimova
Open to Senior SMM roles.

## Summary
- ${p(E["hero.n1"])}
- ${p(E["hero.n2"])}
- ${p(E["hero.n3"])}

## Results (iGaming brands are under NDA)
- 7M+ ${p(E["nums.big"])}
- 500K+ ${p(E["nums.c1"])}
- 3M+ ${p(E["nums.c2"])}
- 10× ${p(E["nums.c3"])}
- 20× ${p(E["nums.c4"])}
- 6× ${p(E["nums.c5"])}
- 7 ${p(E["nums.c6"])}

## Skills
${SK.en.map(s => `- ${s[0]}: ${s[1]} Tools: ${s[2].join(", ")}`).join("\n")}

${BAKE.llmsCases(data)}`);
console.log("built: index.html, ua/index.html, ru/index.html, sitemap.xml, robots.txt, llms.txt");

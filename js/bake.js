/* Text that the page draws with scripts (cases, tenders, skills), written straight into the HTML so that
   search engines, AI assistants and link previews can read it without running JavaScript. The page's own
   scripts replace it with the animated version as soon as they run, so visitors never see it.
   Used by tools/build.mjs and by the admin page when it publishes cases. The site itself never loads this file. */
(function (g) {
  const T = {
    en: { did: "What I did", tenders: "Tenders and smaller projects", skills: "Skills" },
    uk: { did: "Що робила", tenders: "Тендери й менші проєкти", skills: "Навички" },
    ru: { did: "Что делала", tenders: "Тендеры и небольшие проекты", skills: "Навыки" }
  };
  const plain = s => String(s == null ? "" : s).replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  const esc = s => plain(s).replace(/&(?![a-z]+;|#\d+;)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const order = d => d.cases.slice().sort((a, b) => (a.top || 99) - (b.top || 99) || (b.y || 0) - (a.y || 0));

  g.BAKE = {
    /* the case list: every case with its full text (the page itself shows the long text only when a case opens) */
    cases(d, lang) {
      return order(d).map(c => {
        const L = c[lang] || c.en;
        const stats = (L.stats || []).map(s => `<li><b>${esc(s[0])}</b> ${esc(s[1])}</li>`).join("");
        return `<li class="bake"><h3>${esc(c.name)}</h3><p>${esc(L.meta)}</p><p>${esc(L.line)}</p>` +
          (L.body ? `<p>${esc(L.body)}</p>` : "") + (stats ? `<ul>${stats}</ul>` : "") +
          ((L.did || []).length ? `<p>${T[lang].did}: ${L.did.map(esc).join(", ")}</p>` : "") + `</li>`;
      }).join("");
    },
    /* the running line under the list: tenders and short jobs */
    tenders(d, lang) {
      const t = d.tenders || {}, L = t[lang] || t.en || {};
      return `<div class="bake"><h3>${esc(L.name || T[lang].tenders)}</h3><p>${esc(L.line)}</p><ul>` +
        (t.items || []).map(x => `<li><b>${esc(x.name)}</b> ${esc(x[lang] || x.en)}</li>`).join("") + `</ul></div>`;
    },
    /* the skills stage: [title, text, tools] per panel */
    skills(sk, lang) {
      return (sk[lang] || sk.en).map(s => `<article class="bake"><h3>${esc(s[0])}</h3><p>${esc(s[1])}</p><p>${s[2].map(esc).join(", ")}</p></article>`).join("");
    },
    /* the cases part of llms.txt (plain text for AI assistants), English */
    llmsCases(d) {
      const t = d.tenders || {}, L = t.en || {};
      return "## Cases outside iGaming\n\n" + order(d).map(c => {
        const e = c.en;
        return `### ${plain(c.name)}\n${plain(e.meta)}\n${plain(e.line)}` + (e.body ? `\n${plain(e.body)}` : "") +
          ((e.stats || []).length ? "\n" + e.stats.map(s => `- ${plain(s[0])} ${plain(s[1])}`).join("\n") : "") +
          ((e.did || []).length ? `\nWhat I did: ${e.did.map(plain).join(", ")}` : "");
      }).join("\n\n") + `\n\n### ${plain(L.name)}\n${plain(L.line)}\n` + (t.items || []).map(x => `- ${plain(x.name)}: ${plain(x.en)}`).join("\n") + "\n";
    },
    /* replaces the text between <!--bake:NAME--> and <!--/bake:NAME--> */
    put(html, name, inner) {
      const re = new RegExp(`(<!--bake:${name}-->)[\\s\\S]*?(<!--/bake:${name}-->)`);
      return re.test(html) ? html.replace(re, (m, a, b) => a + inner + b) : html;
    }
  };
})(typeof window !== "undefined" ? window : globalThis);

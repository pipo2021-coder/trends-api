// Template del "Informe Big Data" — renderizado por jsreport con recipe "chrome-pdf" y
// engine "handlebars". Se manda inline (content + helpers) en cada render en vez de vivir
// como template guardado en el servidor jsreport: así queda versionado en git y no depende
// de permisos de escritura sobre el servidor compartido.
//
// Fuentes: se evita cualquier @font-face/webfont externo a propósito — no hay garantía de que
// el Chrome headless del servidor tenga salida a internet durante el render. El look
// "condensado" se logra con peso/tracking/mayúsculas sobre fuentes de sistema seguras.

// Isotipo de Polimatía (icono del cerebro, sin wordmark porque el texto "POLIMATIA S.R.L"
// ya está en el masthead) — embebido como base64 en vez de referenciar un archivo: el
// render de jsreport corre en un servidor remoto sin acceso al filesystem de este repo.
// Reescalado a 160px (original 1024px) para no inflar cada request de render.
export const REPORT_LOGO_BASE64 = 'data:image/png;base64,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';

export const REPORT_TEMPLATE_HTML = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<style>
  :root {
    --paper: #F7F4EC;
    --paper-dim: #EFEAD9;
    --ink: #1A1A1A;
    --ink-soft: #55524C;
    --rule: #D8D2C0;
    --red: #C81E3A;
    --red-soft: #F4D9DD;
    --amber: #B4700A;
    --amber-soft: #F3E2C4;
    --green: #1F6F5C;
    --green-soft: #D9E9E1;
    --violet: #6B3FA0;
    --violet-soft: #E5DAF0;
    --slate: #6B6862;
    --slate-soft: #E4E1D6;
  }

  * { box-sizing: border-box; }

  html, body {
    margin: 0;
    padding: 0;
    background: var(--paper);
    color: var(--ink);
    font-family: Georgia, "Times New Roman", serif;
    font-size: 10.5pt;
    line-height: 1.5;
  }

  .display {
    font-family: "Arial Black", "Helvetica Neue", Arial, sans-serif;
    font-weight: 900;
    text-transform: uppercase;
  }

  .mono {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
  }

  .page {
    position: relative;
    width: 210mm;
    min-height: 297mm;
    padding: 16mm 16mm 20mm 16mm;
    break-after: page;
    overflow: hidden;
  }
  .page:last-child { break-after: auto; }

  /* ── Masthead (repetido arriba de cada página) ───────────────────────── */
  .masthead {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    border-bottom: 2px solid var(--ink);
    padding-bottom: 6pt;
    margin-bottom: 16pt;
  }
  .masthead .brand {
    display: flex;
    align-items: center;
    font-family: "Arial Black", "Helvetica Neue", Arial, sans-serif;
    font-weight: 900;
    font-size: 10pt;
    letter-spacing: 0.14em;
  }
  .masthead .brand img {
    height: 16pt;
    width: auto;
    margin-right: 6pt;
  }
  .masthead .meta {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 7.5pt;
    color: var(--ink-soft);
    letter-spacing: 0.03em;
  }

  .eyebrow {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 8pt;
    letter-spacing: 0.16em;
    color: var(--ink-soft);
    text-transform: uppercase;
    margin: 0 0 4pt 0;
  }

  /* ── Portada ──────────────────────────────────────────────────────── */
  .cover-title {
    font-size: 46pt;
    line-height: 0.98;
    letter-spacing: -0.01em;
    margin: 6pt 0 4pt 0;
  }
  .cover-query {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 12pt;
    letter-spacing: 0.04em;
    color: var(--ink-soft);
    margin-bottom: 26pt;
  }
  .cover-query b { color: var(--ink); }

  .stat-strip {
    display: flex;
    border-top: 1px solid var(--ink);
    border-bottom: 1px solid var(--ink);
    margin-bottom: 22pt;
    break-inside: avoid;
  }
  .stat-block {
    flex: 1;
    padding: 10pt 12pt;
    border-right: 1px solid var(--rule);
  }
  .stat-block:last-child { border-right: none; }
  .stat-label {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 7pt;
    letter-spacing: 0.12em;
    color: var(--ink-soft);
    text-transform: uppercase;
    margin-bottom: 3pt;
  }
  .stat-value {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-weight: 700;
    font-size: 20pt;
    color: var(--ink);
  }

  .section-title {
    font-family: "Arial Black", "Helvetica Neue", Arial, sans-serif;
    font-weight: 900;
    font-size: 12pt;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    margin: 0 0 10pt 0;
  }

  /* ── Franja de pulso de sentimiento (elemento de firma) ──────────────── */
  .pulse {
    display: flex;
    height: 22pt;
    width: 100%;
    margin-bottom: 6pt;
    overflow: hidden;
    border: 1px solid var(--ink);
    break-inside: avoid;
  }
  .pulse-seg {
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 7pt;
    font-weight: 700;
    color: #fff;
    letter-spacing: 0.03em;
    white-space: nowrap;
    overflow: hidden;
  }
  .pulse-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 12pt;
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 7.5pt;
    color: var(--ink-soft);
    margin-bottom: 24pt;
  }
  .pulse-legend .dot {
    display: inline-block;
    width: 6pt;
    height: 6pt;
    border-radius: 50%;
    margin-right: 4pt;
    vertical-align: middle;
  }

  .chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6pt;
  }
  .chip {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 8pt;
    font-weight: 700;
    letter-spacing: 0.02em;
    background: var(--ink);
    color: var(--paper);
    padding: 4pt 8pt;
  }

  /* ── Análisis semántico ───────────────────────────────────────────── */
  .wordcloud-frame {
    border: 1px solid var(--ink);
    background: #fff;
    padding: 8pt;
    margin-bottom: 18pt;
    text-align: center;
    break-inside: avoid;
  }
  .wordcloud-frame img { width: 100%; max-width: 480pt; }

  .confianza-badge {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 7.5pt;
    font-weight: 700;
    letter-spacing: 0.06em;
    padding: 3pt 8pt;
    border: 1px solid var(--ink);
  }

  .theme-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 10pt;
    margin-top: 4pt;
  }
  .theme-card {
    width: calc(50% - 5pt);
    border-left: 3px solid var(--ink);
    background: var(--paper-dim);
    padding: 9pt 11pt;
    break-inside: avoid;
  }
  .theme-card .num {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 8pt;
    color: var(--ink-soft);
    letter-spacing: 0.06em;
  }
  .theme-card h4 {
    font-family: "Arial Black", "Helvetica Neue", Arial, sans-serif;
    font-weight: 900;
    font-size: 9.5pt;
    text-transform: uppercase;
    letter-spacing: 0.01em;
    margin: 2pt 0 5pt 0;
  }
  .theme-card p {
    font-size: 9pt;
    color: var(--ink-soft);
    margin: 0 0 6pt 0;
    line-height: 1.45;
  }
  .potencial-badge {
    display: inline-block;
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 7pt;
    font-weight: 700;
    letter-spacing: 0.06em;
    padding: 2pt 6pt;
    color: #fff;
  }

  /* ── Ranking de prioridad ─────────────────────────────────────────── */
  .rank-table {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
    font-size: 9pt;
  }
  .rank-table th {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 7pt;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-soft);
    text-align: left;
    padding: 6pt 8pt;
    border-bottom: 2px solid var(--ink);
  }
  .rank-table td {
    padding: 8pt;
    border-bottom: 1px solid var(--rule);
    vertical-align: middle;
    break-inside: avoid;
  }
  .rank-table td.num { font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-weight: 700; }
  .rank-table td.kw { font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-size: 8pt; color: var(--ink-soft); }
  .rank-pill {
    display: inline-block;
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 7.5pt;
    font-weight: 700;
    letter-spacing: 0.04em;
    padding: 2pt 8pt;
    color: #fff;
  }

  /* ── Videos de referencia ─────────────────────────────────────────── */
  .video-list { list-style: none; margin: 6pt 0 0 0; padding: 0; }
  .video-list li {
    display: flex;
    justify-content: space-between;
    gap: 10pt;
    padding: 5pt 0;
    border-bottom: 1px solid var(--rule);
    font-size: 8.5pt;
  }
  .video-list li:last-child { border-bottom: none; }
  .video-list a {
    color: var(--ink);
    text-decoration: none;
    border-bottom: 1px solid var(--ink);
  }
  .video-list .vstats {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    color: var(--ink-soft);
    white-space: nowrap;
  }

  /* ── Página de señal / tendencia ──────────────────────────────────── */
  .signal-tag {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 8.5pt;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--ink-soft);
    margin-bottom: 3pt;
  }
  .signal-title {
    font-size: 21pt;
    line-height: 1.05;
    margin: 0 0 6pt 0;
  }
  .signal-meta {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 8pt;
    color: var(--ink-soft);
    letter-spacing: 0.03em;
    margin-bottom: 14pt;
  }
  .signal-meta .kw { color: var(--ink); font-weight: 700; }

  .rule { border: none; border-top: 1px solid var(--rule); margin: 14pt 0; }

  .body-copy { font-size: 10pt; line-height: 1.6; color: var(--ink); }

  .evidence { list-style: none; padding: 0; margin: 8pt 0 0 0; }
  .evidence li {
    position: relative;
    padding-left: 14pt;
    margin-bottom: 5pt;
    font-size: 9.5pt;
    color: var(--ink-soft);
  }
  .evidence li:before {
    content: "—";
    position: absolute;
    left: 0;
    color: var(--ink);
  }

  .tone-grid {
    display: flex;
    gap: 10pt;
    margin: 16pt 0;
    break-inside: avoid;
  }
  .tone-card {
    flex: 1;
    border: 1px solid var(--ink);
    padding: 10pt 12pt;
    break-inside: avoid;
  }
  .tone-card .eyebrow { margin-bottom: 6pt; }
  .tone-pill {
    display: inline-block;
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 9pt;
    font-weight: 700;
    letter-spacing: 0.04em;
    padding: 3pt 9pt;
    color: #fff;
  }
  .tone-card .sub {
    margin-top: 6pt;
    font-size: 8.5pt;
    color: var(--ink-soft);
  }

  blockquote.rep-comment {
    margin: 0 0 14pt 0;
    padding: 10pt 14pt;
    background: var(--paper-dim);
    border-left: 3px solid var(--ink);
    font-style: italic;
    font-size: 10pt;
    color: var(--ink);
    break-inside: avoid;
  }
  blockquote.rep-comment:before { content: "\\201C"; }
  blockquote.rep-comment:after { content: "\\201D"; }

  .metric-strip {
    display: flex;
    border-top: 1px solid var(--ink);
    border-bottom: 1px solid var(--ink);
    padding: 8pt 0;
    margin-top: auto;
    break-inside: avoid;
  }
  .metric-strip .m { flex: 1; }
  .metric-strip .m-label {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 6.5pt;
    letter-spacing: 0.1em;
    color: var(--ink-soft);
    text-transform: uppercase;
  }
  .metric-strip .m-value {
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-weight: 700;
    font-size: 13pt;
  }

  /* ── Comparativa / gráficos ───────────────────────────────────────── */
  .chart-frame {
    border: 1px solid var(--ink);
    background: #fff;
    padding: 8pt;
    text-align: center;
    break-inside: avoid;
  }
  .chart-frame img { max-width: 100%; }
  .chart-row {
    display: flex;
    gap: 10pt;
    margin-top: 10pt;
    break-inside: avoid;
  }
  .chart-half { flex: 1; min-width: 0; }

  /* ── Recomendaciones (HTML crudo generado por IA) ────────────────────── */
  .recos h3 {
    font-family: "Arial Black", "Helvetica Neue", Arial, sans-serif;
    font-weight: 900;
    font-size: 12pt;
    text-transform: uppercase;
    letter-spacing: 0.01em;
    border-top: 3px solid var(--ink);
    padding-top: 12pt;
    margin: 22pt 0 8pt 0;
  }
  .recos h3:first-child { margin-top: 0; }
  .recos p { font-size: 9.5pt; color: var(--ink); margin: 0 0 7pt 0; line-height: 1.55; }
  .recos p strong { color: var(--ink); }
  .recos ul { margin: 0 0 7pt 0; padding-left: 14pt; }
  .recos li { font-size: 9.5pt; color: var(--ink-soft); margin-bottom: 3pt; }

  .footer-note {
    position: absolute;
    bottom: 10mm;
    left: 16mm;
    right: 16mm;
    display: flex;
    justify-content: space-between;
    font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace;
    font-size: 6.5pt;
    color: var(--ink-soft);
    letter-spacing: 0.04em;
    border-top: 1px solid var(--rule);
    padding-top: 5pt;
  }
</style>
</head>
<body>

  <!-- ═══════════════════════════════ PORTADA ═══════════════════════════════ -->
  <div class="page">
    <div class="masthead">
      <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · MONITOREO DE SEÑALES SOCIALES</span>
      <span class="meta">EXP. {{scraperId}}</span>
    </div>

    <p class="eyebrow">Informe Big Data</p>
    <h1 class="cover-title display">{{scraper.name}}</h1>
    <p class="cover-query">
      {{#if query}}SEÑAL DE BÚSQUEDA: <b>{{query}}</b> · {{/if}}CORTE: <b>{{formatDate scraperDate false}}</b> · GENERADO: <b>{{formatDate createdAt true}}</b>
    </p>

    <p class="section-title">Métricas generales</p>
    <div class="stat-strip">
      <div class="stat-block">
        <div class="stat-label">Alcance total</div>
        <div class="stat-value mono">{{formatNumber metricas.resumenTotales.totalPlayCount}}</div>
      </div>
      <div class="stat-block">
        <div class="stat-label">Reacciones</div>
        <div class="stat-value mono">{{formatNumber metricas.resumenTotales.totalDiggCount}}</div>
      </div>
      <div class="stat-block">
        <div class="stat-label">Compartidos</div>
        <div class="stat-value mono">{{formatNumber metricas.resumenTotales.totalShareCount}}</div>
      </div>
      <div class="stat-block">
        <div class="stat-label">Posts analizados</div>
        <div class="stat-value mono">{{formatNumber metricas.resumenTotales.totalPosts}}</div>
      </div>
      <div class="stat-block">
        <div class="stat-label">Engagement</div>
        <div class="stat-value mono">{{metricas.indicadores.tasaEngagement}}</div>
      </div>
    </div>

    {{#with (sentimentDistribution trends) as |dist|}}
    {{#if dist.length}}
    <p class="section-title">Distribución de señal por sentimiento del contenido</p>
    <div class="pulse">
      {{#each dist}}
      <div class="pulse-seg" style="width:{{pct}}%;background:{{color}};">{{#if wide}}{{label}} {{pct}}%{{/if}}</div>
      {{/each}}
    </div>
    <div class="pulse-legend">
      {{#each dist}}
      <span><span class="dot" style="background:{{color}};"></span>{{label}} — {{count}} señal{{#if plural}}es{{/if}} ({{pct}}%)</span>
      {{/each}}
    </div>
    {{/if}}
    {{/with}}

    <p class="section-title">Hashtags dominantes</p>
    <div class="chip-row">
      {{#each hashtags}}
      {{#if (lt @index 10)}}<span class="chip">#{{name}} · {{count}}</span>{{/if}}
      {{/each}}
    </div>

    <div class="footer-note">
      <span>INFORME BIG DATA · POLIMATIA S.R.L</span>
      <span>{{scraperId}} · PÁG. 01</span>
    </div>
  </div>

  <!-- ═══════════════════════════════ RANKING DE PRIORIDAD ═══════════════════════════════ -->
  {{#if trends.length}}
  <div class="page">
    <div class="masthead">
      <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · MONITOREO DE SEÑALES SOCIALES</span>
      <span class="meta">EXP. {{scraperId}}</span>
    </div>
    <p class="section-title">Ranking de prioridad</p>
    <p class="body-copy" style="color:var(--ink-soft);margin-bottom:14pt;">Dónde enfocar producción de contenido primero — ordenado por cantidad de publicaciones (el volumen real de cada tema), con alcance y engagement como desempate. No es una estimación de la IA, es un cálculo directo sobre las métricas.</p>
    <table class="rank-table">
      <colgroup>
        <col style="width:4%;">
        <col style="width:26%;">
        <col style="width:9%;">
        <col style="width:12%;">
        <col style="width:10%;">
        <col style="width:8%;">
        <col style="width:12%;">
        <col style="width:19%;">
      </colgroup>
      <thead>
        <tr>
          <th>Nº</th>
          <th>Tema</th>
          <th>Posts</th>
          <th>Alcance total</th>
          <th>Engagement</th>
          <th>Score</th>
          <th>Prioridad</th>
          <th>Continuidad</th>
        </tr>
      </thead>
      <tbody>
        {{#each trends}}
        <tr>
          <td class="num">{{indexPad @index}}</td>
          <td>
            {{tema_principal}}<br/>
            <span class="kw">#{{palabra_clave}}</span>
          </td>
          <td class="num">{{datasets_number}}</td>
          <td class="num">{{formatNumber potencialViral.totalReach}}</td>
          <td class="num">{{analisis.metricas.indicadores.tasaEngagement}}</td>
          <td class="num">{{potencialViral.score}}/100</td>
          <td><span class="rank-pill" style="background:{{priorityColor potencialViral.label}};">{{potencialViral.label}}</span></td>
          <td><span class="rank-pill" style="background:{{continuidadColor continuidad}};">{{continuidadLabel continuidad}}</span></td>
        </tr>
        {{/each}}
      </tbody>
    </table>
    <div class="footer-note">
      <span>INFORME BIG DATA · POLIMATIA S.R.L</span>
      <span>{{scraperId}} · RANKING</span>
    </div>
  </div>
  {{/if}}

  <!-- ═══════════════════════════════ ANÁLISIS SEMÁNTICO ═══════════════════════════════ -->
  <div class="page">
    <div class="masthead">
      <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · MONITOREO DE SEÑALES SOCIALES</span>
      <span class="meta">EXP. {{scraperId}}</span>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:baseline;">
      <p class="section-title" style="margin-bottom:14pt;">Análisis semántico</p>
      {{#if analisisWordCloud.confianza}}<span class="confianza-badge">CONFIANZA {{analisisWordCloud.confianza}}</span>{{/if}}
    </div>

    <div class="wordcloud-frame">
      <img src="{{wordsCloud}}" />
    </div>

    {{#if analisisWordCloud.palabras_clave.length}}
    <p class="eyebrow">Palabras clave dominantes</p>
    <div class="chip-row" style="margin-bottom:20pt;">
      {{#each analisisWordCloud.palabras_clave}}
      <span class="chip">{{this}}</span>
      {{/each}}
    </div>
    {{/if}}

    {{#if analisisWordCloud.temas_emergentes.length}}
    <p class="eyebrow">Temas emergentes</p>
    <div class="theme-grid">
      {{#each analisisWordCloud.temas_emergentes}}
      <div class="theme-card">
        <div class="num">TEMA {{indexPad @index}}</div>
        <h4>{{titulo}}</h4>
        <p>{{resumen}}</p>
        {{#if potencial}}<span class="potencial-badge" style="background:{{priorityColor potencial}};">POTENCIAL {{potencial}}</span>{{/if}}
      </div>
      {{/each}}
    </div>
    {{/if}}

    <div class="footer-note">
      <span>INFORME BIG DATA · POLIMATIA S.R.L</span>
      <span>{{scraperId}} · PÁG. 03</span>
    </div>
  </div>

  <!-- ═══════════════════════════════ COMPARATIVA ═══════════════════════════════ -->
  {{#if trends.length}}
  <div class="page">
    <div class="masthead">
      <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · MONITOREO DE SEÑALES SOCIALES</span>
      <span class="meta">EXP. {{scraperId}}</span>
    </div>
    <p class="section-title">Comparativa de impacto por señal</p>
    <div class="chart-frame">
      <img src="{{trendsChart}}" />
    </div>
    <div class="chart-row">
      <div class="chart-frame chart-half">
        <img src="{{similarityChart}}" />
      </div>
      <div class="chart-frame chart-half">
        <img src="{{bubbleChart}}" />
      </div>
    </div>
    <div class="footer-note">
      <span>INFORME BIG DATA · POLIMATIA S.R.L</span>
      <span>{{scraperId}} · PÁG. 04</span>
    </div>
  </div>
  {{/if}}

  <!-- ═══════════════════════════════ UNA PÁGINA POR SEÑAL ═══════════════════════════════ -->
  {{#each trends}}
  <div class="page" style="display:flex;flex-direction:column;">
    <div class="masthead">
      <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · MONITOREO DE SEÑALES SOCIALES</span>
      <span class="meta">EXP. {{../scraperId}}</span>
    </div>

    <div class="pulse" style="height:6pt;border:none;margin-bottom:14pt;">
      <div class="pulse-seg" style="width:100%;background:{{sentimentColor sentimiento}};"></div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:flex-start;">
      <p class="signal-tag">SEÑAL Nº {{indexPad @index}} · {{datasets_number}} PUBLICACIONES</p>
      {{#if potencialViral}}<span class="rank-pill" style="background:{{priorityColor potencialViral.label}};">PRIORIDAD {{potencialViral.label}} · {{potencialViral.score}}/100</span>{{/if}}
    </div>
    <h2 class="signal-title display">{{tema_principal}}</h2>
    <p class="signal-meta"><span class="kw">#{{palabra_clave}}</span> · REGIÓN: {{region}} · CONFIANZA DEL CLUSTER: {{confianza}}</p>
    {{#if continuidad}}
    <p class="signal-meta">
      <span class="rank-pill" style="background:{{continuidadColor continuidad}};">{{continuidadLabel continuidad}}</span>
      {{#if (eq continuidad.estado "CONTINUA")}} · viene de "{{continuidad.temaAnterior}}" en el corte anterior{{/if}}
    </p>
    {{/if}}

    <p class="eyebrow">Resumen</p>
    <p class="body-copy">{{resumen_ejecutivo}}</p>

    {{#if puntos_clave.length}}
    <p class="eyebrow" style="margin-top:12pt;">Evidencia</p>
    <ul class="evidence">
      {{#each puntos_clave}}
      <li>{{this}}</li>
      {{/each}}
    </ul>
    {{/if}}

    {{#if analisis.topVideos.length}}
    <p class="eyebrow" style="margin-top:12pt;">Videos de referencia</p>
    <ul class="video-list">
      {{#each analisis.topVideos}}
      <li>
        <a href="{{webVideoUrl}}">@{{autor}} — ver video →</a>
        <span class="vstats">{{formatNumber playCount}} plays · {{formatNumber diggCount}} likes</span>
      </li>
      {{/each}}
    </ul>
    {{/if}}

    <div class="tone-grid">
      <div class="tone-card">
        <p class="eyebrow">Tono del contenido</p>
        <span class="tone-pill" style="background:{{sentimentColor sentimiento}};">{{sentimentLabel sentimiento}}</span>
        <p class="sub">Clasificación del caption/video según la IA de tendencias.</p>
      </div>
      <div class="tone-card">
        <p class="eyebrow">Reacción de la audiencia</p>
        {{#if feeling}}
        <span class="tone-pill" style="background:{{sentimentColor feeling.feeling}};">{{sentimentLabel feeling.feeling}}</span>
        <p class="sub">{{feeling.summary}}</p>
        {{#if feeling.valid_count}}<p class="sub mono">{{feeling.valid_count}} comentarios válidos{{#if feeling.discarded_count}} · {{feeling.discarded_count}} descartados{{/if}} · confianza {{percent feeling.trust}}</p>{{/if}}
        {{else}}
        <span class="tone-pill" style="background:var(--slate);">SIN ANALIZAR</span>
        <p class="sub">Todavía no se generó el análisis de comentarios para esta señal.</p>
        {{/if}}
      </div>
    </div>

    {{#if feeling.representative_sentence}}
    <blockquote class="rep-comment">{{feeling.representative_sentence}}</blockquote>
    {{/if}}

    <div style="flex:1;"></div>

    {{#if analisis.metricas}}
    <div class="metric-strip">
      <div class="m">
        <div class="m-label">Alcance</div>
        <div class="m-value">{{formatNumber analisis.metricas.resumenTotales.totalPlayCount}}</div>
      </div>
      <div class="m">
        <div class="m-label">Interacciones</div>
        <div class="m-value">{{formatNumber analisis.metricas.resumenTotales.totalDiggCount}}</div>
      </div>
      <div class="m">
        <div class="m-label">Shares</div>
        <div class="m-value">{{formatNumber analisis.metricas.resumenTotales.totalShareCount}}</div>
      </div>
      <div class="m">
        <div class="m-label">Engagement</div>
        <div class="m-value">{{analisis.metricas.indicadores.tasaEngagement}}</div>
      </div>
    </div>
    {{/if}}

    <div class="footer-note" style="position:static;margin-top:8pt;">
      <span>INFORME BIG DATA · POLIMATIA S.R.L</span>
      <span>{{../scraperId}} · SEÑAL {{indexPad @index}}</span>
    </div>
  </div>
  {{/each}}

  <!-- ═══════════════════════════════ RECOMENDACIONES ═══════════════════════════════ -->
  {{#if recomendaciones}}
  <div class="page">
    <div class="masthead">
      <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · MONITOREO DE SEÑALES SOCIALES</span>
      <span class="meta">EXP. {{scraperId}}</span>
    </div>
    <p class="section-title">Brief de producción — equipo de contenido</p>
    <p class="body-copy" style="color:var(--ink-soft);margin-bottom:6pt;">Una propuesta de contenido lista para ejecutar por cada señal detectada, con formato y plataforma sugeridos según el tono y el alcance.</p>
    <div class="recos">{{{recomendaciones}}}</div>
    <div class="footer-note">
      <span>INFORME BIG DATA · POLIMATIA S.R.L</span>
      <span>{{scraperId}} · RECOMENDACIONES</span>
    </div>
  </div>
  {{/if}}

</body>
</html>
`;

// Helpers de Handlebars — jsreport registra como helper cada función top-level de este script.
export const REPORT_TEMPLATE_HELPERS = `
function formatNumber(n) {
  if (n === null || n === undefined || isNaN(n)) return '0';
  var abs = Math.abs(n);
  if (abs >= 1000000) return (n / 1000000).toFixed(1).replace(/\\.0$/, '') + 'M';
  if (abs >= 1000) return (n / 1000).toFixed(1).replace(/\\.0$/, '') + 'K';
  return String(Math.round(n));
}

function formatDate(value, withTime) {
  if (!value) return '—';
  // Fechas puras "YYYY-MM-DD" (sin horario, ej. la fecha de corte de un reporte) se
  // muestran ancladas a UTC — sin esto, un servidor en una zona horaria detrás de UTC
  // (ej. Bolivia, UTC-4) las corre un día hacia atrás al pasarlas por toLocaleString
  // sin timeZone explícito (que usa la hora local del proceso). Los timestamps reales
  // (number o ISO con horario) siguen mostrando la hora local del servidor, sin cambios.
  if (typeof value === 'string' && /^\\d{4}-\\d{2}-\\d{2}$/.test(value)) {
    var dateOnly = new Date(value + 'T00:00:00Z');
    if (isNaN(dateOnly.getTime())) return '—';
    return dateOnly.toLocaleString('es-BO', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).toUpperCase();
  }
  var d = typeof value === 'number' ? new Date(value * 1000) : new Date(value);
  if (isNaN(d.getTime())) return '—';
  var opts = { day: '2-digit', month: 'short', year: 'numeric' };
  if (withTime === true) {
    opts.hour = '2-digit';
    opts.minute = '2-digit';
    opts.hour12 = false;
  }
  return d.toLocaleString('es-BO', opts).toUpperCase();
}

function percent(n) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  return Math.round(n * 100) + '%';
}

function indexPad(i) {
  return String(i + 1).padStart(2, '0');
}

function lt(a, b) {
  return a < b;
}

function eq(a, b) {
  return a === b;
}

// Cubre las dos escalas de sentimiento del sistema: "sentimiento" (tono del contenido,
// asignado al generar tendencias) y "feeling.feeling" (reacción de audiencia, asignado al
// analizar comentarios) — vocabularios distintos, mismo mapa de color.
var SENTIMENT_MAP = {
  ENOJO:          { color: '#C81E3A', label: 'Enojo' },
  ENOJADO:        { color: '#C81E3A', label: 'Enojo' },
  PREOCUPACION:   { color: '#B4700A', label: 'Preocupación' },
  PREOCUPADO:     { color: '#B4700A', label: 'Preocupación' },
  HUMOR:          { color: '#6B3FA0', label: 'Humor' },
  SARCASTICO:     { color: '#6B3FA0', label: 'Sarcasmo' },
  ALEGRIA:        { color: '#1F6F5C', label: 'Alegría' },
  MUY_POSITIVO:   { color: '#1F6F5C', label: 'Muy positivo' },
  POSITIVO:       { color: '#1F6F5C', label: 'Positivo' },
  INFORMATIVO:    { color: '#6B6862', label: 'Informativo' },
  NEUTRAL:        { color: '#6B6862', label: 'Neutral' },
};

function sentimentColor(value) {
  var entry = SENTIMENT_MAP[value];
  return entry ? entry.color : '#6B6862';
}

function sentimentLabel(value) {
  var entry = SENTIMENT_MAP[value];
  return entry ? entry.label : (value || 'Sin clasificar');
}

// Color para niveles de prioridad/potencial (ALTA/MEDIA/BAJA) — deliberadamente separado del
// mapa de sentimiento: acá "ALTA" es una buena noticia (foco de contenido), no una emoción.
var PRIORITY_COLOR = {
  ALTA: '#1F6F5C',
  MEDIA: '#B4700A',
  BAJA: '#6B6862',
};

function priorityColor(value) {
  return PRIORITY_COLOR[value] || '#6B6862';
}

// Continuidad día a día de una señal respecto al corte anterior (ver ReportsService.calcularContinuidad).
var CONTINUIDAD_COLOR = {
  NUEVO: '#6B3FA0',
  CRECIENDO: '#1F6F5C',
  BAJANDO: '#C81E3A',
  ESTABLE: '#B4700A',
};

function continuidadColor(continuidad) {
  if (!continuidad) return '#6B6862';
  var key = continuidad.estado === 'NUEVO' ? 'NUEVO' : (continuidad.direccion || 'ESTABLE');
  return CONTINUIDAD_COLOR[key] || '#6B6862';
}

function continuidadLabel(continuidad) {
  if (!continuidad) return '';
  if (continuidad.estado === 'NUEVO') return 'NUEVO';
  var flecha = continuidad.direccion === 'CRECIENDO' ? '▲' : continuidad.direccion === 'BAJANDO' ? '▼' : '=';
  var pct = (continuidad.deltaReachPct === null || continuidad.deltaReachPct === undefined) ? '' : ' ' + (continuidad.deltaReachPct > 0 ? '+' : '') + continuidad.deltaReachPct + '%';
  return flecha + pct;
}

// Agrupa las señales del reporte por "sentimiento" (tono del contenido) para la franja de
// pulso de la portada. Se calcula acá (no en el backend) para no tener que agregar un campo
// nuevo al schema de Report solo para esto.
function sentimentDistribution(trends) {
  if (!trends || !trends.length) return [];
  var counts = {};
  trends.forEach(function (t) {
    var key = t.sentimiento || 'INFORMATIVO';
    counts[key] = (counts[key] || 0) + 1;
  });
  var total = trends.length;
  var order = ['ENOJO', 'PREOCUPACION', 'HUMOR', 'ALEGRIA', 'INFORMATIVO'];
  var out = [];
  order.forEach(function (k) {
    if (counts[k]) out.push(makeEntry(k, counts[k], total));
  });
  Object.keys(counts).forEach(function (k) {
    if (order.indexOf(k) === -1) out.push(makeEntry(k, counts[k], total));
  });
  return out;

  function makeEntry(key, count, total) {
    var pct = Math.round((count / total) * 100);
    return {
      key: key,
      count: count,
      pct: pct,
      wide: pct >= 12,
      plural: count > 1,
      color: sentimentColor(key),
      label: sentimentLabel(key),
    };
  }
}
`;

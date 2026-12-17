import { REPORT_LOGO_BASE64, REPORT_TEMPLATE_HELPERS } from '../reports/report-template';

export const PAGE_INSIGHTS_REPORT_HELPERS = REPORT_TEMPLATE_HELPERS + `
function platformColor(platform) {
  var map = { facebook: '#6B3FA0', instagram: '#B4700A', tiktok: '#1F6F5C' };
  return map[platform] || '#6B6862';
}

function platformLabel(platform) {
  var map = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok' };
  return map[platform] || platform;
}

function formatPercent(n) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  var sign = n > 0 ? '+' : '';
  return sign + n.toFixed(1).replace('.', ',') + '%';
}

function formatRate(n) {
  if (n === null || n === undefined || isNaN(n)) return '0,0';
  return n.toFixed(1).replace('.', ',');
}

function trendPillColor(trend) {
  var map = { up: '#1F6F5C', down: '#C81E3A', flat: '#B4700A' };
  return map[trend] || '#6B6862';
}

function trendPillLabel(trend) {
  var map = { up: 'CRECIENDO', down: 'BAJANDO', flat: 'ESTABLE' };
  return map[trend] || '—';
}

function gt(a, b) {
  return a > b;
}
`;

export const PAGE_INSIGHTS_REPORT_TEMPLATE_HTML = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<style>
  :root {
    --paper: #F7F4EC;
    --ink: #1A1A1A;
    --ink-soft: #55524C;
    --rule: #D8D2C0;
    --red: #C81E3A;
    --amber: #B4700A;
    --green: #1F6F5C;
    --violet: #6B3FA0;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: var(--paper); color: var(--ink); font-family: Georgia, "Times New Roman", serif; font-size: 10.5pt; line-height: 1.5; }
  .display { font-family: "Arial Black", "Helvetica Neue", Arial, sans-serif; font-weight: 900; text-transform: uppercase; }
  .mono { font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; }
  .page { position: relative; width: 210mm; min-height: 297mm; padding: 16mm 16mm 20mm 16mm; break-after: page; overflow: hidden; }
  .page:last-child { break-after: auto; }
  .masthead { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid var(--ink); padding-bottom: 6pt; margin-bottom: 16pt; }
  .masthead .brand { display: flex; align-items: center; font-family: "Arial Black", "Helvetica Neue", Arial, sans-serif; font-weight: 900; font-size: 10pt; letter-spacing: 0.14em; }
  .masthead .brand img { height: 16pt; width: auto; margin-right: 6pt; }
  .masthead .meta { font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-size: 7.5pt; color: var(--ink-soft); letter-spacing: 0.03em; }
  .eyebrow { font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-size: 8pt; letter-spacing: 0.16em; color: var(--ink-soft); text-transform: uppercase; margin: 0 0 4pt 0; }
  .cover-title { font-size: 46pt; line-height: 0.98; letter-spacing: -0.01em; margin: 6pt 0 4pt 0; }
  .cover-query { font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-size: 12pt; letter-spacing: 0.04em; color: var(--ink-soft); margin-bottom: 26pt; }
  .cover-query b { color: var(--ink); }
  .stat-strip { display: flex; border-top: 1px solid var(--ink); border-bottom: 1px solid var(--ink); margin-bottom: 22pt; break-inside: avoid; }
  .stat-block { flex: 1; min-width: 0; padding: 10pt 12pt; border-right: 1px solid var(--rule); }
  .stat-block:last-child { border-right: none; }
  .stat-label { font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-size: 7pt; letter-spacing: 0.12em; color: var(--ink-soft); text-transform: uppercase; margin-bottom: 3pt; }
  .stat-value { font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-weight: 700; font-size: 20pt; color: var(--ink); }
  .stat-delta { font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-size: 8pt; margin-top: 3pt; font-weight: 700; }
  .up { color: var(--green); }
  .down { color: var(--red); }
  .section-title { font-family: "Arial Black", "Helvetica Neue", Arial, sans-serif; font-weight: 900; font-size: 12pt; letter-spacing: 0.04em; text-transform: uppercase; margin: 0 0 10pt 0; }
  .section-note { font-size: 9pt; color: var(--ink-soft); margin: -4pt 0 12pt 0; line-height: 1.5; }
  .chip-row { display: flex; flex-wrap: wrap; gap: 6pt; }
  .chip { font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-size: 8pt; font-weight: 700; letter-spacing: 0.02em; background: var(--ink); color: var(--paper); padding: 4pt 8pt; }
  .footer-note { position: absolute; bottom: 14mm; left: 16mm; right: 16mm; padding-top: 8pt; border-top: 1px solid var(--rule); display: flex; justify-content: space-between; font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-size: 7.5pt; letter-spacing: 0.05em; color: var(--ink-soft); text-transform: uppercase; }
  .chart-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12pt; }
  .chart-frame { border: 1px solid var(--ink); background: #fff; padding: 8pt; margin-bottom: 14pt; break-inside: avoid; }
  .chart-frame img { width: 100%; max-width: 100%; }
  .rank-table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 9pt; }
  .rank-table th { font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-size: 7pt; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-soft); text-align: left; padding: 6pt 8pt; border-bottom: 2px solid var(--ink); }
  .rank-table td { padding: 7pt 8pt; border-bottom: 1px solid var(--rule); vertical-align: middle; break-inside: avoid; }
  .rank-table td.num { font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-weight: 700; }
  .rank-pill { display: inline-block; font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-size: 7.5pt; font-weight: 700; letter-spacing: 0.03em; padding: 2pt 8pt; color: #fff; }
  .platform-grid { display: flex; gap: 10pt; margin-bottom: 18pt; }
  .platform-card { flex: 1; border: 1px solid var(--ink); padding: 10pt 12pt; break-inside: avoid; }
  .platform-card .name { font-family: Consolas, monospace; font-size: 8pt; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 8pt; display: flex; align-items: center; }
  .platform-card .name .dot { width: 8pt; height: 8pt; border-radius: 50%; margin-right: 6pt; }
  .platform-card .row { display: flex; justify-content: space-between; font-size: 9pt; padding: 3pt 0; border-bottom: 1px dotted var(--rule); }
  .platform-card .row:last-child { border-bottom: none; }
  .platform-card .row .v { font-family: Consolas, monospace; font-weight: 700; }
  .video-list { list-style: none; margin: 0; padding: 0; }
  .video-list li { display: flex; justify-content: space-between; gap: 10pt; padding: 6pt 0; border-bottom: 1px solid var(--rule); font-size: 9pt; break-inside: avoid; }
  .video-list li:last-child { border-bottom: none; }
  .video-list .kw { font-family: Consolas, monospace; font-size: 7.5pt; color: var(--ink-soft); }
  a { color: inherit; text-decoration: none; }
  a.post-link, a.page-name-link { border-bottom: 1px dotted var(--ink-soft); }
  .page-url { display: block; font-family: Consolas, "DejaVu Sans Mono", Menlo, monospace; font-size: 7pt; color: var(--ink-soft); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; margin-top: 1pt; }
  .video-list .vstats { font-family: Consolas, monospace; color: var(--ink-soft); white-space: nowrap; font-size: 8pt; text-align: right; }
</style>
</head>
<body>

<!-- ═══════════ PORTADA ═══════════ -->
<div class="page">
  <div class="masthead">
    <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · PAGE INSIGHTS</span>
    <span class="meta">CORTE {{formatDate date false}}</span>
  </div>
  <p class="eyebrow">Informe de crecimiento diario</p>
  <h1 class="cover-title display">Page Insights</h1>
  <p class="cover-query">VENTANA: <b>últimos 7 días</b> · CORTE: <b>{{formatDate date false}}</b> · GENERADO: <b>{{formatDate generatedAt true}}</b></p>

  <p class="section-title">Métricas generales</p>
  <div class="stat-strip">
    <div class="stat-block">
      <div class="stat-label">Seguidores totales</div>
      <div class="stat-value">{{formatNumber global.followers.value}}</div>
      <div class="stat-delta {{#if global.followers.delta_pct}}{{#if (gt global.followers.delta_pct 0)}}up{{else}}down{{/if}}{{/if}}">{{formatPercent global.followers.delta_pct}}</div>
    </div>
    <div class="stat-block">
      <div class="stat-label">Visualizaciones (7d)</div>
      <div class="stat-value">{{formatNumber global.impressions.value}}</div>
      <div class="stat-delta {{#if global.impressions.delta_pct}}{{#if (gt global.impressions.delta_pct 0)}}up{{else}}down{{/if}}{{/if}}">{{formatPercent global.impressions.delta_pct}}</div>
    </div>
    <div class="stat-block">
      <div class="stat-label">Engagement</div>
      <div class="stat-value">{{formatRate global.engagement_rate.value}}%</div>
    </div>
    <div class="stat-block">
      <div class="stat-label">Posts/día (prom.)</div>
      <div class="stat-value">{{formatNumber global.posts_count.value}}</div>
    </div>
    <div class="stat-block">
      <div class="stat-label">Páginas activas</div>
      <div class="stat-value">{{activePagesTotal}}</div>
    </div>
  </div>

  <p class="section-title">Medios activos por plataforma</p>
  <div class="chip-row">
    {{#each activePagesByPlatform}}
    <span class="chip">{{platformLabel platform}} · {{active}}/{{total}}</span>
    {{/each}}
  </div>

  <div class="footer-note">
    <span>PAGE INSIGHTS · POLIMATIA S.R.L</span>
    <span>{{date}} · PÁG. 01</span>
  </div>
</div>

<!-- ═══════════ CRECIMIENTO 7 DÍAS ═══════════ -->
<div class="page">
  <div class="masthead">
    <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · PAGE INSIGHTS</span>
    <span class="meta">CORTE {{formatDate date false}}</span>
  </div>
  <p class="section-title">Crecimiento — últimos 7 días</p>
  <p class="section-note">Seguidores, visualizaciones, engagement y volumen de publicación por día, comparados entre plataformas.</p>
  <div class="chart-grid">
    <div class="chart-frame"><img src="{{growthFollowersChart}}" /></div>
    <div class="chart-frame"><img src="{{growthViewsChart}}" /></div>
    <div class="chart-frame"><img src="{{growthEngagementChart}}" /></div>
    <div class="chart-frame"><img src="{{growthPostsChart}}" /></div>
  </div>
  <div class="footer-note">
    <span>PAGE INSIGHTS · POLIMATIA S.R.L</span>
    <span>{{date}} · CRECIMIENTO</span>
  </div>
</div>

<!-- ═══════════ PROYECCIÓN ═══════════ -->
<div class="page">
  <div class="masthead">
    <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · PAGE INSIGHTS</span>
    <span class="meta">CORTE {{formatDate date false}}</span>
  </div>
  <p class="section-title">Proyección de alcance — próximos 7 días</p>
  <p class="section-note">Regresión lineal sobre los últimos 30 días · banda de confianza ±1,96σ sobre los residuos.</p>
  <div class="chart-grid">
    <div class="chart-frame"><img src="{{forecastFollowersChart}}" /></div>
    <div class="chart-frame"><img src="{{forecastImpressionsChart}}" /></div>
  </div>
  <div class="footer-note">
    <span>PAGE INSIGHTS · POLIMATIA S.R.L</span>
    <span>{{date}} · PROYECCIÓN</span>
  </div>
</div>

<!-- ═══════════ TOP MOVERS ═══════════ -->
<div class="page">
  <div class="masthead">
    <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · PAGE INSIGHTS</span>
    <span class="meta">CORTE {{formatDate date false}}</span>
  </div>
  <p class="section-title">Ranking de crecimiento — top movers</p>
  <p class="section-note">Ordenado por variación de seguidores en 7 días.</p>
  <table class="rank-table">
    <colgroup><col style="width:5%;"><col style="width:34%;"><col style="width:14%;"><col style="width:15%;"><col style="width:12%;"><col style="width:14%;"></colgroup>
    <thead><tr><th>Nº</th><th>Página</th><th>Plataforma</th><th>Seguidores</th><th>Δ 7d</th><th>Tendencia</th></tr></thead>
    <tbody>
      {{#each topMovers}}
      <tr>
        <td class="num">{{indexPad @index}}</td>
        <td><a class="page-name-link" href="{{url}}">{{name}}</a><span class="page-url">{{url}}</span></td>
        <td><span class="rank-pill" style="background:{{platformColor platform}};">{{platformLabel platform}}</span></td>
        <td class="num">{{formatNumber followers}}</td>
        <td class="num">{{formatPercent deltaPct}}</td>
        <td><span class="rank-pill" style="background:{{trendPillColor trend}};">{{trendPillLabel trend}}</span></td>
      </tr>
      {{/each}}
    </tbody>
  </table>
  <div class="footer-note">
    <span>PAGE INSIGHTS · POLIMATIA S.R.L</span>
    <span>{{date}} · RANKING</span>
  </div>
</div>

<!-- ═══════════ TOP SEGUIDORES ═══════════ -->
<div class="page">
  <div class="masthead">
    <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · PAGE INSIGHTS</span>
    <span class="meta">CORTE {{formatDate date false}}</span>
  </div>
  <p class="section-title">Top seguidores — ranking absoluto</p>
  <table class="rank-table">
    <colgroup><col style="width:5%;"><col style="width:40%;"><col style="width:18%;"><col style="width:20%;"><col style="width:17%;"></colgroup>
    <thead><tr><th>Nº</th><th>Página</th><th>Plataforma</th><th>Seguidores</th><th>Δ 7d</th></tr></thead>
    <tbody>
      {{#each topFollowers}}
      <tr>
        <td class="num">{{indexPad @index}}</td>
        <td><a class="page-name-link" href="{{url}}">{{name}}</a><span class="page-url">{{url}}</span></td>
        <td><span class="rank-pill" style="background:{{platformColor platform}};">{{platformLabel platform}}</span></td>
        <td class="num">{{formatNumber followers}}</td>
        <td class="num">{{formatPercent deltaPct}}</td>
      </tr>
      {{/each}}
    </tbody>
  </table>
  <div class="footer-note">
    <span>PAGE INSIGHTS · POLIMATIA S.R.L</span>
    <span>{{date}} · TOP SEGUIDORES</span>
  </div>
</div>

<!-- ═══════════ TOP PUBLICACIONES ═══════════ -->
<div class="page">
  <div class="masthead">
    <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · PAGE INSIGHTS</span>
    <span class="meta">CORTE {{formatDate date false}}</span>
  </div>
  <p class="section-title">Top publicaciones — mayor engagement</p>
  <ul class="video-list">
    {{#each topPostsEngagement}}
    <li>
      <div>{{#if permalinkUrl}}<a class="post-link" href="{{permalinkUrl}}">{{description}}</a>{{else}}{{description}}{{/if}}<br/><span class="kw">{{#if pageUrl}}<a class="page-name-link" href="{{pageUrl}}">{{pageName}}</a>{{else}}{{pageName}}{{/if}} · {{platformLabel platform}}</span></div>
      <div class="vstats">{{formatNumber likes}} likes · {{formatNumber comments}} com. · {{formatNumber shares}} shares</div>
    </li>
    {{/each}}
  </ul>
  <p class="section-title" style="margin-top:18pt;">Top publicaciones — mayor alcance</p>
  <ul class="video-list">
    {{#each topPostsViews}}
    <li>
      <div>{{#if permalinkUrl}}<a class="post-link" href="{{permalinkUrl}}">{{description}}</a>{{else}}{{description}}{{/if}}<br/><span class="kw">{{#if pageUrl}}<a class="page-name-link" href="{{pageUrl}}">{{pageName}}</a>{{else}}{{pageName}}{{/if}} · {{platformLabel platform}}</span></div>
      <div class="vstats">{{formatNumber views}} views · {{formatNumber likes}} likes</div>
    </li>
    {{/each}}
  </ul>
  <div class="footer-note">
    <span>PAGE INSIGHTS · POLIMATIA S.R.L</span>
    <span>{{date}} · TOP PUBLICACIONES</span>
  </div>
</div>

<!-- ═══════════ DESGLOSE COMPLETO POR PÁGINA (paginado) ═══════════ -->
{{#each byPagePaginated}}
<div class="page">
  <div class="masthead">
    <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · PAGE INSIGHTS</span>
    <span class="meta">CORTE {{formatDate ../date false}}</span>
  </div>
  <p class="section-title">Desglose completo — todas las páginas{{#if @first}} ({{../byPageTotal}} activas){{/if}}</p>
  <table class="rank-table">
    <colgroup><col style="width:30%;"><col style="width:16%;"><col style="width:16%;"><col style="width:13%;"><col style="width:13%;"><col style="width:12%;"></colgroup>
    <thead><tr><th>Página</th><th>Plataforma</th><th>Seguidores</th><th>Δ 7d</th><th>Engag.</th><th>Posts hoy</th></tr></thead>
    <tbody>
      {{#each this}}
      <tr>
        <td><a class="page-name-link" href="{{url}}">{{name}}</a><span class="page-url">{{url}}</span></td>
        <td><span class="rank-pill" style="background:{{platformColor platform}};">{{platformLabel platform}}</span></td>
        <td class="num">{{formatNumber followers}}</td>
        <td class="num">{{formatPercent deltaPct}}</td>
        <td class="num">{{formatRate engagementRate}}%</td>
        <td class="num">{{postsCount}}</td>
      </tr>
      {{/each}}
    </tbody>
  </table>
  <div class="footer-note">
    <span>PAGE INSIGHTS · POLIMATIA S.R.L</span>
    <span>{{../date}} · DESGLOSE COMPLETO</span>
  </div>
</div>
{{/each}}

<!-- ═══════════ PLATAFORMA / REGIÓN ═══════════ -->
<div class="page">
  <div class="masthead">
    <span class="brand"><img src="${REPORT_LOGO_BASE64}" alt="Polimatía" />POLIMATIA S.R.L · PAGE INSIGHTS</span>
    <span class="meta">CORTE {{formatDate date false}}</span>
  </div>
  <p class="section-title">Desglose por plataforma</p>
  <div class="platform-grid">
    {{#each byPlatformCards}}
    <div class="platform-card">
      <div class="name"><span class="dot" style="background:{{platformColor platform}};"></span>{{platformLabel platform}}</div>
      <div class="row"><span>Seguidores</span><span class="v">{{formatNumber followers}}</span></div>
      <div class="row"><span>Δ 7d</span><span class="v">{{formatPercent deltaPct}}</span></div>
      <div class="row"><span>Engagement</span><span class="v">{{formatRate engagementRate}}%</span></div>
      <div class="row"><span>Posts hoy</span><span class="v">{{postsCount}}</span></div>
    </div>
    {{/each}}
  </div>
  <p class="section-title">Desglose por región</p>
  <table class="rank-table">
    <colgroup><col style="width:34%;"><col style="width:22%;"><col style="width:22%;"><col style="width:22%;"></colgroup>
    <thead><tr><th>Región</th><th>Seguidores</th><th>Δ 7d</th><th>Engagement</th></tr></thead>
    <tbody>
      {{#each byRegion}}
      <tr>
        <td>{{region}}</td>
        <td class="num">{{formatNumber followers}}</td>
        <td class="num">{{formatPercent deltaPct}}</td>
        <td class="num">{{formatRate engagementRate}}%</td>
      </tr>
      {{/each}}
    </tbody>
  </table>
  <div class="footer-note">
    <span>PAGE INSIGHTS · POLIMATIA S.R.L</span>
    <span>{{date}} · PLATAFORMA/REGIÓN</span>
  </div>
</div>

</body>
</html>`;

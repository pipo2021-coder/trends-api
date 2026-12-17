# Build multi-stage. Base Debian (no Alpine): skia-canvas descarga un binario nativo prebuilt
# para linux-x64-gnu durante npm install — no hay build disponible para musl/Alpine.
#
# npm install, no npm ci: el package-lock.json se genera en macOS y no trae las dependencias
# opcionales nativas de Linux (mismo problema que en scraper-dashboard) — npm ci es estricto
# con el lockfile y falla en el build de Linux. No volver a npm ci sin resolver ese mismatch
# de plataforma primero.

# ── Etapa 1: build ───────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm install

COPY . .
RUN npm run build

# ── Etapa 2: producción ──────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS production
WORKDIR /app
ENV NODE_ENV=production

# fontconfig + DejaVu Sans: skia-canvas (reports.service.ts) los necesita en runtime para
# renderizar los gráficos del reporte (funnel, stacked bar, heatmap, burbujas, wordcloud) —
# report-template.ts fija "DejaVu Sans"/"DejaVu Sans Mono" explícitamente en los charts.
RUN apt-get update && apt-get install -y --no-install-recommends \
    fonts-dejavu-core \
    libfontconfig1 \
    && rm -rf /var/lib/apt/lists/*

# Solo dependencias de producción (más liviano que copiar el node_modules del builder, que
# incluye devDependencies como typescript/jest/ts-node).
COPY package.json package-lock.json ./
RUN npm install --omit=dev && npm cache clean --force

# pm2-runtime en vez de "pm2 start": corre en foreground (no demoniza) y reenvía señales
# correctamente, imprescindible para que el contenedor pare/reinicie bien.
RUN npm install -g pm2

COPY --from=builder /app/dist ./dist
COPY ecosystem.config.js ./

RUN chown -R node:node /app
USER node

EXPOSE 3000
CMD ["pm2-runtime", "start", "ecosystem.config.js", "--env", "production"]

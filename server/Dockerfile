# ==============================================================================
# ESTÁGIO 1: verificação e build do backend prescmed-api (Node.js 24 LTS)
# Contexto de build: raiz do repositório (acessa shared/ e tsconfig.server.json)
# ==============================================================================
FROM node:24-alpine AS builder

WORKDIR /app

RUN printf '{"type":"module"}\n' > /app/package.json

COPY server/package.json server/package-lock.json ./server/
RUN npm --prefix server ci --no-audit --no-fund

COPY tsconfig.server.json ./
COPY shared ./shared
COPY server ./server

RUN npm --prefix server run lint \
    && npm --prefix server run test \
    && npm --prefix server run build

# ==============================================================================
# ESTÁGIO 2: runtime enxuto não-root (apenas deps de produção + dist-server/)
# ==============================================================================
FROM node:24-alpine AS runner

WORKDIR /app

COPY --chown=node:node server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force \
    && chown -R node:node /app/node_modules

COPY --chown=node:node --from=builder /app/dist-server ./dist-server

ENV NODE_ENV=production
ENV PORT=8080

USER node

RUN node --input-type=module -e "import('./dist-server/server/src/app.js').then((m) => { if (typeof m.createApp !== 'function') process.exit(1); })"

EXPOSE 8080

CMD ["node", "dist-server/server/src/index.js"]

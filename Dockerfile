# syntax=docker/dockerfile:1
# ---- build ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
# package-lock.json is generated with npm 11; npm 10 (bundled with node:22) rejects it
# (optional peer resolution differs, e.g. "Missing: crossws@0.4.17 from lock file").
RUN npm install -g npm@11.19.1 --no-audit --no-fund && npm ci --ignore-scripts
COPY . .
RUN npx nuxt prepare && npm run build

# ---- runtime ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    NITRO_HOST=0.0.0.0 \
    NITRO_PORT=3000 \
    NUXT_UPLOAD_DIR=/data/uploads \
    MIGRATIONS_DIR=/app/migrations
WORKDIR /app
# Operator scripts (migrate, invite, family) need only pg + drizzle-orm.
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/server/db/migrations ./migrations
RUN cd scripts && npm init -y >/dev/null && npm install --omit=dev --no-audit --no-fund pg@8.23.1 drizzle-orm@0.45.4 \
 && rm -f seed-dummy.mjs \
 && mkdir -p /data/uploads && chown -R node:node /data
COPY --from=build --chown=node:node /app/.output ./.output
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", ".output/server/index.mjs"]

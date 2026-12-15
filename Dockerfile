FROM node:26-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:26-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3481 LUNA_DB=/app/.local/luna.sqlite
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY public ./public
COPY data ./data
COPY config ./config
COPY scripts/seed.ts ./scripts/seed.ts
COPY src ./src
COPY package.json next.config.mjs ./
RUN mkdir -p .local && chown node:node .local
USER node
EXPOSE 3481
CMD ["sh", "-ec", "export LUNA_ORIGIN=http://127.0.0.1:$PORT; if [ ! -s \"$LUNA_DB\" ]; then npm run seed; fi; exec node node_modules/next/dist/bin/next start -H 0.0.0.0 -p \"$PORT\""]

FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_API_URL=http://localhost:8080
ARG NEXT_PUBLIC_AI_API_URL=http://localhost:8000
ARG NEXT_PUBLIC_WS_URL=ws://localhost:8000
ARG NEXT_PUBLIC_AI_WS_URL=

ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_AI_API_URL=$NEXT_PUBLIC_AI_API_URL
ENV NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL
ENV NEXT_PUBLIC_AI_WS_URL=$NEXT_PUBLIC_AI_WS_URL

RUN npm run build
# `next export` should produce HTML routes, but some tooling/environments may leave
# stray `*.txt` artifacts (e.g. `/login.txt`) that mobile browsers might open.
# They are not part of the app and can confuse users, so remove them.
RUN if [ -d out ]; then find out -maxdepth 1 -type f -name '*.txt' -delete; fi

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
# Static export output (because next.config.js uses `output: 'export'`)
COPY --from=builder /app/out ./out
COPY --from=builder /app/public ./public

# Tiny static file server
RUN npm i -g serve@14

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:3000 >/dev/null || exit 1

# IMPORTANT: do NOT use SPA mode (-s/--single) for Next.js static export.
# It rewrites all routes to /index.html, breaking /login, /register, etc.
CMD ["serve", "out", "-l", "3000"]

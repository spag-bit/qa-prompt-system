# ──────────────────────────────────────────────
# Development Dockerfile for qa-engine-backend
# ──────────────────────────────────────────────

FROM node:22-alpine
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9 --activate

COPY package.json ./
RUN pnpm install

COPY . .

EXPOSE 4000

CMD ["pnpm", "dev"]

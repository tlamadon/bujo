# The base image is Docker's official `node`, pulled from Amazon's public
# mirror of the Docker library rather than from Docker Hub: Hub rate-limits
# and at times refuses the shared addresses CI runners pull from, which
# fails the build before it starts.
ARG NODE_IMAGE=public.ecr.aws/docker/library/node:20-alpine

# ── Stage 1: Build frontend ─────────────────────────
FROM ${NODE_IMAGE} AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
# npm workspaces: their manifests must be present for npm ci to install their deps
COPY packages/core/package.json packages/core/
COPY packages/cli/package.json packages/cli/
RUN npm ci --legacy-peer-deps
COPY . .
RUN npm run build

# ── Stage 2: Build server ──────────────────────────
FROM ${NODE_IMAGE} AS server
WORKDIR /app
COPY middleware/package.json middleware/package-lock.json ./
RUN npm ci
COPY middleware/ .
RUN npm run build

# ── Stage 3: Run ───────────────────────────────────
FROM ${NODE_IMAGE}
WORKDIR /app
COPY --from=server /app/dist ./dist
COPY --from=server /app/node_modules ./node_modules
COPY --from=frontend /app/dist ./public
EXPOSE 3000
CMD ["node", "dist/index.js"]

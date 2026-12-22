# The web for the local environment, served as the static files that Cloudflare Pages will serve in
# production (ADR-0004). Built from the repository root:
#   docker build -f docker/web/Dockerfile --build-arg VITE_API_BASE_URL=http://127.0.0.1:3000 .
FROM node:24.24.0-trixie-slim AS build
WORKDIR /repo
# Corepack reads the pnpm version from `packageManager` in `package.json`, so it is written only once.
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

# Manifests first: this layer is only rebuilt when the dependencies change.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/domain/package.json packages/domain/
COPY packages/tokens/package.json packages/tokens/
RUN pnpm install --frozen-lockfile --filter @cocotta/web...

COPY apps/web apps/web
COPY packages/contracts packages/contracts
# The web checks a new password and the shape of an email with the rules of the domain (ADR-0011).
COPY packages/domain packages/domain
COPY packages/tokens packages/tokens

# They end up inside the public JavaScript, so build arguments are enough, and none is a secret.
# Each one reaches `pnpm ... run build` as a variable of its environment, so none needs an ENV.
# The build refuses to run without the web key and the project of Firebase (ADR-0011), and
# without a Sentry DSN, it leaves Sentry out (ADR-0006).
ARG VITE_API_BASE_URL
ARG VITE_PHOTO_STORAGE_URL
ARG VITE_FIREBASE_API_KEY
ARG VITE_FIREBASE_PROJECT_ID
ARG VITE_FIREBASE_AUTH_EMULATOR_HOST
ARG VITE_SENTRY_DSN
ARG VITE_SENTRY_ENVIRONMENT
ARG VITE_SENTRY_RELEASE
ARG VITE_SENTRY_SAMPLE_RATE
RUN pnpm --filter @cocotta/web... run build

# This image already runs as a non-root user and listens on 8080.
FROM nginxinc/nginx-unprivileged:1.31.7-alpine3.24@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e AS web
COPY docker/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html

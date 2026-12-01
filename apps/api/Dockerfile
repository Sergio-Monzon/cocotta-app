# The API image. Built from the repository root:
#   docker build -f apps/api/Dockerfile .
#
# The last stage, `api`, is the default and has no demo data. Compose also builds `seed`, which adds
# the demo seeds on top of the same files (ADR-0004).
FROM node:24.22.3-trixie-slim AS node

FROM node AS build
WORKDIR /repo
# Corepack reads the pnpm version from `packageManager` in `package.json`, so it is written only once.
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

# Manifests first: this layer is only rebuilt when the dependencies change.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY packages/contracts/package.json packages/contracts/
RUN pnpm install --frozen-lockfile --filter @cocotta/api...

COPY apps/api apps/api
COPY packages/contracts packages/contracts
RUN pnpm --filter @cocotta/api... run build

# A folder with production dependencies only, plus what `files` lists in `apps/api/package.json`.
# Injecting copies `@cocotta/contracts` into it. Without that, or with `--legacy`, it stays a link to
# `/repo/packages/contracts`, which does not exist in the final image, and the API does not start.
RUN pnpm --config.injectWorkspacePackages=true --filter @cocotta/api deploy --prod /deployed

FROM node AS runtime
WORKDIR /app
ENV NODE_ENV=production
# The files stay owned by root, and the process cannot change its own code.
COPY --from=build /deployed ./
USER node

FROM runtime AS seed
COPY apps/api/seeds/demo seeds/demo
CMD ["npm", "run", "--silent", "seed"]

FROM runtime AS api
EXPOSE 3000
CMD ["node", "dist/main.js"]

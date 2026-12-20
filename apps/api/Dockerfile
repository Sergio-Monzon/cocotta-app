# The API image. Built from the repository root:
#   docker build -f apps/api/Dockerfile .
#
# The last stage, `api`, is the default and has no demo data. Compose also builds `seed`, which adds
# the demo seeds on top of the same files (ADR-0004).
FROM node:24.24.0-trixie-slim AS node

FROM node AS build
WORKDIR /repo
# Corepack reads the pnpm version from `packageManager` in `package.json`, so it is written only once.
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

# Manifests first: this layer is only rebuilt when the dependencies change.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY packages/contracts/package.json packages/contracts/
COPY packages/domain/package.json packages/domain/
RUN pnpm install --frozen-lockfile --filter @cocotta/api...

COPY apps/api apps/api
COPY packages/contracts packages/contracts
COPY packages/domain packages/domain
RUN pnpm --filter @cocotta/api... run build

# A folder with production dependencies only, plus what `files` lists in `apps/api/package.json`.
# Injecting copies `@cocotta/contracts` and `@cocotta/domain` into it. Without that, or with
# `--legacy`, each stays a link to its folder under `/repo/packages`, which does not exist in the
# final image, and the API does not start.
RUN pnpm --config.injectWorkspacePackages=true --filter @cocotta/api deploy --prod /deployed

FROM node AS runtime
WORKDIR /app
ENV NODE_ENV=production
# One pool of memory for every thread. With one for each, what a photo took did not go back to the
# system, and some photos in a row filled the 512 MB of the demo (ADR-0016).
ENV MALLOC_ARENA_MAX=1
# The files stay owned by root, and the process cannot change its own code.
COPY --from=build /deployed ./
USER node

FROM runtime AS seed
COPY apps/api/seeds/demo seeds/demo
CMD ["npm", "run", "--silent", "seed"]

FROM runtime AS api
EXPOSE 3000
CMD ["node", "dist/main.js"]

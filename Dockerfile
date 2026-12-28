FROM node:krypton-alpine AS deps
WORKDIR /usr/app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
RUN npm ci -w apps/api --ignore-scripts

FROM deps AS builder
COPY apps/api ./apps/api
RUN npm run build -w apps/api

FROM node:krypton-alpine AS web-builder
WORKDIR /usr/app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
RUN npm ci -w apps/web --ignore-scripts
COPY apps/web ./apps/web
RUN npm run build -w apps/web

FROM node:krypton-alpine AS runner
WORKDIR /usr/app
ENV NODE_ENV=prod
ENV WEB_DIST_PATH=/usr/app/apps/web/dist/browser
ENV TRUST_PROXY=1
ENV RELEASES_PATH=/usr/app/releases
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
RUN npm ci --omit=dev -w apps/api --ignore-scripts
COPY --from=builder --chown=node:node /usr/app/apps/api/dist ./apps/api/dist
COPY --from=web-builder --chown=node:node /usr/app/apps/web/dist/arqueo/browser ./apps/web/dist/browser
COPY --chown=node:node apps/landing/src/content/releases ./releases
USER node
CMD ["node", "apps/api/dist/src/main.js"]

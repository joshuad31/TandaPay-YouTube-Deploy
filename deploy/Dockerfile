# syntax=docker/dockerfile:1
FROM node:20-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY web ./web
COPY tsconfig.json ./
RUN npm run build:web

FROM caddy:2.8-alpine
COPY --from=build /app/web/dist /usr/share/caddy
COPY deploy/Caddyfile /etc/caddy/Caddyfile
EXPOSE 80 443

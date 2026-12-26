FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS base
WORKDIR /app
COPY LICENSE cloud/package.json ./
COPY cloud/server server
RUN mkdir /data /vault && chown node:node /data /vault && chmod 700 /data /vault
USER node

FROM base AS tests
COPY cloud/tests tests
RUN node --test tests/*.test.ts

FROM base AS service
COPY cloud/web web
COPY assets/branding/app-icon.svg web/mark.svg
COPY assets/branding/ui web/icons
EXPOSE 8787
CMD ["node", "server/index.ts"]

FROM node:26-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS base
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

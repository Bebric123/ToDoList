FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY index.html vite.config.js ./
COPY src ./src

ARG VITE_DOCKER=true
ENV VITE_DOCKER=$VITE_DOCKER
ARG VITE_API_URL=
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

FROM nginx:1.27-alpine

RUN apk add --no-cache wget

COPY nginx.docker.conf /etc/nginx/conf.d/default.conf
COPY docker-entrypoint-web.sh /docker-entrypoint-web.sh
RUN sed -i 's/\r$//' /docker-entrypoint-web.sh && chmod +x /docker-entrypoint-web.sh

COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

ENTRYPOINT ["/docker-entrypoint-web.sh"]

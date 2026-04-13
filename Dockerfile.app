# Один образ: API + статика SPA (один порт → нет 405 от nginx и нет CORS между :8080 и :3000)

FROM node:20-alpine AS frontend-build
WORKDIR /fe
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
ENV VITE_RELATIVE_API=true
RUN npm run build

FROM node:20-alpine
WORKDIR /app
RUN apk add --no-cache python3 make g++
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/src ./src
COPY --from=frontend-build /fe/dist ./public
ENV NODE_ENV=production
ENV SERVE_FRONTEND=1
ENV FRONTEND_DIST=/app/public
ENV PORT=8080
EXPOSE 8080
CMD ["node", "src/index.js"]

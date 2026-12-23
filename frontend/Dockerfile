FROM node:26-alpine AS builder
WORKDIR /app
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

# Package metadata for GitHub Container Registry (GHCR)
LABEL org.opencontainers.image.title="Strata UI (Frontend)"
LABEL org.opencontainers.image.description="React + Vite + Tailwind CSS v4 dashboard served via Nginx"
LABEL org.opencontainers.image.source="https://github.com/team-strata09/AI-Powered-Smart-Inventory-and-Sales-Forecasting-System"
LABEL org.opencontainers.image.url="https://strata-dk.duckdns.org"
LABEL org.opencontainers.image.documentation="https://strata-dk.duckdns.org/docs"
LABEL org.opencontainers.image.version="1.0.0"
LABEL org.opencontainers.image.licenses="MIT"

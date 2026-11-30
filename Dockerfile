# Stage 1: Build the React + TypeScript + Vite application
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ARG VITE_ADMIN_PIN
RUN if [ -n "$VITE_ADMIN_PIN" ]; then export VITE_ADMIN_PIN; fi && npm run build

# Stage 2: Serve production assets with Nginx on port 3000
FROM nginx:alpine

RUN rm -rf /etc/nginx/conf.d/default.conf /usr/share/nginx/html/*
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 3000
CMD ["nginx", "-g", "daemon off;"]

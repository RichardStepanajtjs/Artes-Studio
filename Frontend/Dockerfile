FROM node:24-slim AS build

WORKDIR /Frontend

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Unprivileged nginx: runs as a non-root user and can listen on 4200.
FROM nginxinc/nginx-unprivileged:1.29-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /Frontend/dist/artes-studio/browser /usr/share/nginx/html

EXPOSE 4200

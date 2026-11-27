FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG VITE_API_BASE_URL
ARG VITE_PUBLIC_API_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_PUBLIC_API_URL=$VITE_PUBLIC_API_URL

# Secrets pasted with stray spaces/newlines break every URL built from them; strip all whitespace.
RUN export VITE_API_BASE_URL="$(printf %s "$VITE_API_BASE_URL" | tr -d '[:space:]')" \
 && export VITE_PUBLIC_API_URL="$(printf %s "$VITE_PUBLIC_API_URL" | tr -d '[:space:]')" \
 && npm run build

FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]

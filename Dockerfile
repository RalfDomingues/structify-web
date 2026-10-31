FROM node:22-bookworm-slim AS build
WORKDIR /workspace
RUN npm install --global npm@11.13.0
ENV LEFTHOOK=0
COPY . .
RUN npm ci --ignore-scripts
ARG STRUCTIFY_API_URL=/
ENV STRUCTIFY_API_URL=${STRUCTIFY_API_URL}
RUN npm run build

FROM nginx:alpine
COPY --from=build /workspace/dist/structify-web/browser/ /usr/share/nginx/html/
RUN printf '%s\n' \
  'server {' \
  '  listen 80;' \
  '  server_name _;' \
  '  root /usr/share/nginx/html;' \
  '  index index.html;' \
  '  location = /config.js { add_header Cache-Control "no-store"; try_files $uri =404; }' \
  '  location /api/ {' \
  '    proxy_pass http://api:8080;' \
  '    proxy_set_header Host $host;' \
  '    proxy_set_header X-Real-IP $remote_addr;' \
  '    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;' \
  '    proxy_set_header X-Forwarded-Proto $http_x_forwarded_proto;' \
  '  }' \
  '  location / { try_files $uri $uri/ /index.html; }' \
  '}' > /etc/nginx/conf.d/default.conf
EXPOSE 80

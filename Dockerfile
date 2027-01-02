# Single container: builds the React app, then serves it and the API from Express.
# Databases live in /data. With LITESTREAM_* set, they are restored from B2 on boot and streamed back continuously,
# so a host that wipes its disk (Render free) loses nothing. Without it, mount a persistent volume at /data instead.
FROM node:24-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx vite build

FROM node:24-slim
WORKDIR /app
ADD https://github.com/benbjohnson/litestream/releases/download/v0.3.13/litestream-v0.3.13-linux-amd64.deb /tmp/litestream.deb
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/* && dpkg -i /tmp/litestream.deb && rm /tmp/litestream.deb
ENV NODE_ENV=production PORT=4000 CONTENT_DB_PATH=/data/content.db USER_DB_PATH=/data/users.db UPLOADS_DIR=/data/uploads BACKUP_DIR=/data/backups
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY scripts ./scripts
COPY content/snapshot.json ./content/snapshot.json
COPY content/new ./content/new
COPY litestream.yml /etc/litestream.yml
COPY --from=build /app/dist ./dist
RUN chmod +x scripts/start.sh
EXPOSE 4000
HEALTHCHECK CMD node -e "fetch('http://localhost:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "scripts/start.sh"]

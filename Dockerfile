# Single container: builds the React app, then serves it and the API from Express.
# Mount a persistent volume at /data for both SQLite databases and uploads.
FROM node:24-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx vite build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production PORT=4000 CONTENT_DB_PATH=/data/content.db USER_DB_PATH=/data/users.db UPLOADS_DIR=/data/uploads BACKUP_DIR=/data/backups
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY scripts ./scripts
COPY --from=build /app/dist ./dist
EXPOSE 4000
HEALTHCHECK CMD node -e "fetch('http://localhost:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/index.js"]

FROM node:26-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && mkdir -p /data && chown node:node /data
ENV HOST=0.0.0.0 PORT=4190 CAMPUS_DATA=/data
USER node
EXPOSE 4190
HEALTHCHECK CMD node -e "fetch('http://127.0.0.1:4190/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","server/main.mjs"]

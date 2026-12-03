FROM node:22-slim

WORKDIR /app

COPY package.json ./
RUN npm install --no-audit --no-fund

COPY . .
ENV VITE_DOCKER_MODE=true
RUN npm run build

ENV NODE_ENV=production
ENV DOCKER_MODE=true
EXPOSE 3000

CMD ["npx", "tsx", "server.ts"]

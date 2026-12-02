FROM node:22-alpine

WORKDIR /app/login-app-backend

COPY login-app-backend/package*.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY login-app-backend/ ./
COPY images/ /app/images/

RUN mkdir -p /app/login-app-backend/uploads /app/login-app-backend/knowledge/artifacts

EXPOSE 3001
CMD ["node", "server.js"]

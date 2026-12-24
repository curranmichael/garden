FROM node:26-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.mjs ./
ENV NODE_ENV=production DATA_DIR=/data PORT=3030
EXPOSE 3030
CMD ["node", "server.mjs"]

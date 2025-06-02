FROM node:20.17.0-alpine3.20

WORKDIR /app

# Install dependencies first for better layer caching
COPY package.json package-lock.json ./

RUN npm ci --only=production

# Copy source
COPY . .

EXPOSE 3000

CMD ["node", "src/server.js"]

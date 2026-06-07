FROM node:20.17.0-alpine3.20

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci

COPY . .

EXPOSE 3000

CMD ["node", "src/server.js"]

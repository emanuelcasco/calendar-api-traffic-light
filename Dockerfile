FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY dist/ dist/
COPY public/ public/

ENV NODE_ENV=production
EXPOSE 3100

CMD ["node", "dist/src/server.js"]

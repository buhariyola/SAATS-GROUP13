FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm install tsx --no-save --no-audit --no-fund
COPY . .
EXPOSE 4000
CMD ["npx", "tsx", "src/index.ts"]

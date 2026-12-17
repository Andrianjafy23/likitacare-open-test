FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages ./packages
COPY apps/api ./apps/api
COPY apps/web/package.json ./apps/web/package.json
RUN npm ci
RUN npm run build -w @starter/api
WORKDIR /app/apps/api
EXPOSE 3000
CMD ["sh", "-c", "npm run db:migrate && npm run start:prod"]

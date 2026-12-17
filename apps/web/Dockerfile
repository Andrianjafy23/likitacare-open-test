FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages ./packages
COPY apps ./apps
RUN npm ci
WORKDIR /app/apps/web
EXPOSE 4200
CMD ["npm", "run", "start", "--", "--host", "0.0.0.0", "--proxy-config", "proxy.docker.conf.json"]

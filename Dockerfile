FROM node:18-alpine
WORKDIR /app
COPY pnpm-lock.yaml package.json ./
RUN npm install -g pnpm && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build || true
ENV NODE_ENV=production
EXPOSE 3000
CMD ["pnpm","dev"]
# Stage 1: Build Backend
FROM node:20-alpine AS backend-build
WORKDIR /app/backend
COPY backend/server/package*.json ./
RUN npm install --ignore-scripts --no-fund --no-audit
COPY backend/server/ ./
RUN npx prisma generate
RUN npm run build

# Stage 2: Build Frontend
FROM node:20-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/client/package*.json ./
RUN npm install --ignore-scripts --no-fund --no-audit
COPY frontend/client/ ./
ARG NEXT_PUBLIC_API_ENDPOINT=/api/backend/
ARG NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY
ARG NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT
ARG NEXT_PUBLIC_RECAPTCHA_VERSION
ARG NEXT_PUBLIC_RECAPTCHA_SITE_KEY
ENV NEXT_PUBLIC_API_ENDPOINT=$NEXT_PUBLIC_API_ENDPOINT
ENV NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY=$NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY
ENV NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT=$NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT
ENV NEXT_PUBLIC_RECAPTCHA_VERSION=$NEXT_PUBLIC_RECAPTCHA_VERSION
ENV NEXT_PUBLIC_RECAPTCHA_SITE_KEY=$NEXT_PUBLIC_RECAPTCHA_SITE_KEY
RUN npm run build

# Stage 3: Production
FROM node:20-alpine
WORKDIR /app

RUN npm install -g pm2

# Install backend production dependencies
COPY --from=backend-build /app/backend/package*.json ./backend/
RUN cd backend && npm install --ignore-scripts --omit=dev --no-fund --no-audit
COPY --from=backend-build /app/backend/dist ./backend/dist
COPY --from=backend-build /app/backend/prisma ./backend/prisma
RUN cd backend && npx prisma generate

# Copy frontend standalone build
COPY --from=frontend-build /app/frontend/.next/standalone ./frontend
COPY --from=frontend-build /app/frontend/.next/static ./frontend/.next/static
COPY --from=frontend-build /app/frontend/public ./frontend/public

# Add PM2 config
COPY ecosystem.config.js .

CMD ["pm2-runtime", "ecosystem.config.js"]

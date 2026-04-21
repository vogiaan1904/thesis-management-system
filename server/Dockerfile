FROM node:22-alpine

WORKDIR /app

# Prisma schema engine requires OpenSSL
RUN apk add --no-cache openssl

# Install dependencies (layer-cached separately from source)
COPY server/package.json server/package-lock.json ./
RUN npm ci

# Generate Prisma client from schema
COPY server/prisma ./prisma
RUN npx prisma generate

# Source is mounted as a volume at runtime — no COPY needed here.
# Run migrations then start in watch mode.
CMD ["sh", "-c", "npm run start:dev"]

FROM node:22-alpine

WORKDIR /app

# Install dependencies (layer-cached separately from source)
COPY client/package.json client/package-lock.json ./
RUN npm ci

# Source is mounted as a volume at runtime — no COPY needed here.
# Expose on all interfaces so Docker port mapping works.
CMD ["npm", "run", "dev", "--", "--host"]

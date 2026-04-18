FROM node:20-alpine

# Install openssl for Prisma
RUN apk add --no-cache openssl

WORKDIR /usr/src/app

# Copy package files and install dependencies
COPY --chown=node:node package*.json ./
RUN npm install

# Copy source code
COPY --chown=node:node . .

# Ensure the node user has access to everything
RUN chown -R node:node /usr/src/app

USER node

# Expose backend port
EXPOSE 8000

# Start NestJS in development mode, ensuring prisma is generated and migrations are applied
CMD ["sh", "-c", "npx prisma generate && npx prisma migrate deploy && npm run start:dev"]

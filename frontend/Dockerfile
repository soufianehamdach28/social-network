FROM node:20-alpine

WORKDIR /usr/src/app

# Copy package files and install dependencies
COPY --chown=node:node package*.json ./
RUN npm install

# Copy source code
COPY --chown=node:node . .

# Ensure .next is writable by node user
RUN mkdir -p .next && chown -R node:node .next

USER node

# Expose frontend port
EXPOSE 3000

# Run Next.js in development mode
CMD ["npm", "run", "dev"]

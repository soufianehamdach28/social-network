FROM node:20-alpine

# Set working directory
WORKDIR /usr/src/app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install

# Copy source code (this is mostly for building, in dev docker-compose overrides and mounts this directory)
COPY . .

# Expose backend port
EXPOSE 8000

# Start NestJS in development mode
CMD ["npm", "run", "start:dev"]

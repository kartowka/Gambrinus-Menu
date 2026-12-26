# Production stage - Node 24 LTS Alpine (no native C++ build tools needed)
FROM node:24-alpine AS production

# Install dumb-init for proper PID 1 signal handling
RUN apk add --no-cache dumb-init

# Create non-root user and group
RUN addgroup -g 1001 -S nodejs && \
    adduser -S appuser -u 1001 -G nodejs

# Set working directory
WORKDIR /app

# Copy package manifests (including package-lock.json) for deterministic install
COPY package*.json ./

# Install production dependencies only
RUN npm ci --omit=dev --no-audit --no-fund && \
    npm cache clean --force

# Copy application source and migration scripts with non-root ownership
COPY --chown=appuser:nodejs src/ ./src/
COPY --chown=appuser:nodejs scripts/ ./scripts/

# Switch to non-root user
USER appuser

# Expose application port
EXPOSE 3000

# Use dumb-init for proper signal handling
ENTRYPOINT ["dumb-init", "--"]

# Start application
CMD ["node", "src/server.js"]

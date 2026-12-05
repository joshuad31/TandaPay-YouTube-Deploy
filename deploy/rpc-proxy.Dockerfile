FROM node:20-bookworm-slim
WORKDIR /app
COPY deploy/rpc-proxy.mjs ./
USER node
EXPOSE 3000
CMD ["node", "rpc-proxy.mjs"]

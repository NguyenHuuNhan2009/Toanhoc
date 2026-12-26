# Hệ thống thi thử VSAT CBT: một ảnh chứa cả máy chủ API và giao diện đã dựng.
# Dựng:  docker build -t thi-vsat .
# Chạy:  docker run -p 3100:3100 -v thi-vsat-data:/data -e ADMIN_USERNAME=quantri -e ADMIN_PASSWORD='mật-khẩu-mạnh' thi-vsat
# Thêm --build-arg WITH_LIBREOFFICE=1 để chuyển công thức MathType (ảnh WMF/EMF) trong file Word sang PNG (ảnh lớn hơn ~400 MB).
# Nếu Docker Hub giới hạn lượt tải: --build-arg NODE_IMAGE=public.ecr.aws/docker/library/node:22-bookworm-slim

ARG NODE_IMAGE=node:22-bookworm-slim
FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev

FROM ${NODE_IMAGE}
ARG WITH_LIBREOFFICE=0
RUN if [ "$WITH_LIBREOFFICE" = "1" ]; then \
      apt-get update && apt-get install -y --no-install-recommends libreoffice-draw && rm -rf /var/lib/apt/lists/*; \
    fi
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3100 \
    DATA_DIR=/data
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/shared ./shared
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME ["/data"]
EXPOSE 3100
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3100)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.ts"]

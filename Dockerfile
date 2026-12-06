FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY cutgrill-frontend/package.json cutgrill-frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY cutgrill-frontend/ ./
RUN npm run build

FROM python:3.12-slim-bookworm AS runtime
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PORT=7860 HOME=/home/user
RUN useradd --create-home --uid 1000 user
WORKDIR /home/user/app
COPY cutgrill-backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=user:user cutgrill-backend/ ./cutgrill-backend/
COPY --chown=user:user --from=frontend /build/dist ./cutgrill-frontend/dist
COPY --chown=user:user run.py ./run.py
RUN mkdir -p /home/user/app/data && chown user:user /home/user/app/data
ENV DATA_DIR=/home/user/app/data HOST=0.0.0.0
USER user
EXPOSE 7860
CMD ["python", "run.py"]

# Contenedor del frontend para DESARROLLO (servidor de Vite).
# La versión para el servidor (archivos compilados con Caddy) es Dockerfile.prod.

FROM node:24-alpine

WORKDIR /app

# Primero solo la lista de librerías: este paso se reutiliza mientras no cambie.
COPY package.json package-lock.json ./
RUN npm install

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev"]

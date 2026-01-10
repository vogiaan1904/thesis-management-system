# Stage 1: Build
FROM golang:1.22-alpine AS builder
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
ENV CGO_ENABLED=0
RUN go build -ldflags="-s -w" -o main .

# Stage 2: Runtime (distroless)
FROM gcr.io/distroless/static-debian12
COPY --from=builder /app/main /main

USER nonroot:nonroot

EXPOSE 8080
CMD ["/main"]

# Final Image Creation Stage

# Stage 2: Runtime (alpine)
FROM alpine:3.19
COPY --from=builder /app/main /main

USER nonroot:nonroot


EXPOSE 8080
CMD ["/main"]
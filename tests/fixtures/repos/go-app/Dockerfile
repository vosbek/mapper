FROM golang:1.21-alpine AS builder
WORKDIR /app
COPY go.* ./
RUN go mod download
COPY . .
RUN go build -o /bin/server ./cmd/server

FROM alpine:3.19
COPY --from=builder /bin/server /bin/server
EXPOSE 8080
CMD ["/bin/server"]

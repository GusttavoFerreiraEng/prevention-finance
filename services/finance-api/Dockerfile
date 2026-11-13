FROM golang:1.27.4-alpine AS build
WORKDIR /src
COPY go.mod go.sum* ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go test ./... && CGO_ENABLED=0 go build -o /finance-api ./cmd/api
FROM alpine:3.24
RUN adduser -D -u 10001 app
USER app
COPY --from=build /finance-api /finance-api
EXPOSE 8081
ENTRYPOINT ["/finance-api"]

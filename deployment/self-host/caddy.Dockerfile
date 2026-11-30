FROM caddy:2-alpine

RUN addgroup -S -g 10001 appsvc \
    && adduser -S -D -H -u 10001 -G appsvc appsvc
COPY --chown=10001:10001 deployment/self-host/Caddyfile /etc/caddy/Caddyfile
COPY --chown=10001:10001 dist /srv/dist
USER 10001:10001
ENV XDG_CONFIG_HOME=/tmp/caddy-config XDG_DATA_HOME=/tmp/caddy-data
EXPOSE 8080
ENTRYPOINT ["caddy"]
CMD ["run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]

FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates zstd libgomp1 libstdc++6 && rm -rf /var/lib/apt/lists/*
ENV OLLAMA_HOST=0.0.0.0:11434
ENTRYPOINT ["/usr/local/bin/ollama"]
CMD ["serve"]

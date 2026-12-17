FROM debian:trixie-slim
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends texlive-latex-base texlive-latex-recommended texlive-fonts-recommended && rm -rf /var/lib/apt/lists/*
ENV HOME=/tmp openin_any=p openout_any=p
USER 65534:65534
WORKDIR /tmp
CMD ["sh","-ec","cat > resume.tex; pdflatex -interaction=nonstopmode -halt-on-error -no-shell-escape resume.tex >&2; cat resume.pdf"]

# Linux Firefox for local CI. Playwright's Firefox does not start on recent macOS.
FROM mcr.microsoft.com/playwright:v1.64.0-noble
RUN apt-get update -qq && apt-get install -y -qq unzip >/dev/null \
  && curl -fsSL https://bun.sh/install | bash -s "bun-v1.4.3" >/dev/null
ENV PATH=/root/.bun/bin:$PATH

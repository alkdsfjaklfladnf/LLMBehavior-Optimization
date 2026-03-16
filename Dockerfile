FROM node:22-bookworm

# System dependencies including PostgreSQL
RUN apt-get update && apt-get install -y \
    git \
    curl \
    jq \
    vim \
    ripgrep \
    fzf \
    postgresql \
    postgresql-client \
    && rm -rf /var/lib/apt/lists/*

# Install AI CLIs and Paperclip globally
RUN npm install -g @anthropic-ai/claude-code @google/gemini-cli @openai/codex paperclipai

# Create config directories
RUN mkdir -p /root/.gemini /root/.paperclip

# Create workspace
WORKDIR /workspace

# Install project dependencies if package.json is mounted
COPY package.json ./
RUN npm install || true

# Default shell
SHELL ["/bin/bash", "-c"]

# Verify installations on build
RUN claude --version && gemini --version && codex --version && paperclipai --version

CMD ["/bin/bash"]

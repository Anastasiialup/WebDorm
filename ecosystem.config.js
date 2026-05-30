module.exports = {
  apps: [
    {
      name: 'backend',
      script: '/bin/sh',
      args: '-c "node $(find /app/backend/dist -name main.js | head -n 1)"',
      cwd: '/app/backend',
      env: {
        PORT: 3000,
      },
    },
    {
      name: 'frontend',
      script: '/bin/sh',
      args: '-c "SERVER=$(find /app/frontend -name server.js | head -n 1) && cd $(dirname \\$SERVER) && node server.js"',
      cwd: '/app/frontend',
      env: {
        PORT: process.env.PORT || 3001,
        HOSTNAME: '0.0.0.0',
        AUTH_TRUST_HOST: 'true',
        NEXT_PUBLIC_API_ENDPOINT: '/api/backend/',
        BACKEND_URL: 'http://localhost:3000/',
      },
    },
  ],
};

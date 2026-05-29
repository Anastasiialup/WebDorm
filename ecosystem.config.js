module.exports = {
  apps: [
    {
      name: 'backend',
      script: 'npm',
      args: 'run start:prod',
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
        NEXT_PUBLIC_API_ENDPOINT: '/api/backend/',
        BACKEND_URL: 'http://localhost:3000/',
      },
    },
  ],
};

module.exports = {
  apps: [
    {
      name: 'backend',
      script: 'node',
      args: 'dist/main.js',
      cwd: '/app/backend',
      env: {
        PORT: 3000,
      },
    },
    {
      name: 'frontend',
      script: 'node',
      args: 'server.js',
      cwd: '/app/frontend',
      env: {
        // Render or Koyeb passes the port dynamically via process.env.PORT
        PORT: process.env.PORT || 3001,
        NEXT_PUBLIC_API_ENDPOINT: '/api/backend/',
        BACKEND_URL: 'http://localhost:3000/',
      },
    },
  ],
};

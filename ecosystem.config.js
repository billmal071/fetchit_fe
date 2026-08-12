const ENV_SUFFIX = process.env.DEPLOY_ENV || 'development';

module.exports = {
  apps: [
    {
      name: `fetchit-fe-${ENV_SUFFIX}`,
      // Next.js standalone build entrypoint. The build step copies
      // .next/standalone/. to the deploy root, so server.js sits next to
      // this config on the server.
      script: 'server.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      // Crashloop backstop: a process must stay up at least `min_uptime` to
      // count as a healthy start. If it keeps exiting sooner, PM2 gives up
      // after `max_restarts` consecutive fast crashes and marks the app
      // "errored" (visible/alertable) instead of retrying forever.
      min_uptime: '30s',
      max_restarts: 10,
      max_memory_restart: '512M',
      // NODE_ENV must be 'production' for the standalone server across all
      // deploy targets; the dev/staging/prod split is baked into NEXT_PUBLIC_*
      // values at build time, not selected at runtime.
      env_development: {
        NODE_ENV: 'production',
        PORT: 6200,
        HOSTNAME: '127.0.0.1',
      },
      env_staging: {
        NODE_ENV: 'production',
        PORT: 6201,
        HOSTNAME: '127.0.0.1',
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 6202,
        HOSTNAME: '127.0.0.1',
      },
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      log_file: './logs/pm2-combined.log',
      time: true,
      merge_logs: true,
    },
  ],
};

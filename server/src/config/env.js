export const config = {
  host: '127.0.0.1', // local only: there is no login, so never listen on the network
  port: Number(process.env.PORT) || 4000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/assignment_tracker',
  allowedOrigins: [
    process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    process.env.EXTENSION_ORIGIN,
  ].filter(Boolean),
};

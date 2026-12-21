import { configureDatabase } from './db.js';
import { handleRequest } from './routes.js';

export default async ({ req, res, log, error }) => {
  configureDatabase(req);
  return handleRequest(req, res, log, error);
};

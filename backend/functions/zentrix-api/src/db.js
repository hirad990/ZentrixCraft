import { Client, ID, Query, TablesDB } from 'node-appwrite';
import { DATABASE_ID } from './config.js';

const endpoint = process.env.APPWRITE_FUNCTION_API_ENDPOINT || 'https://fra.cloud.appwrite.io/v1';
const projectId = process.env.APPWRITE_FUNCTION_PROJECT_ID || '6b2685c000022b1bb5d8';

export let database;

export function configureDatabase(req) {
  const headers = req?.headers || {};
  const apiKey = headers['x-appwrite-key'] || headers['X-Appwrite-Key'] || process.env.APPWRITE_SERVER_KEY;
  database = typeof apiKey === 'string' && apiKey.length > 0
    ? new TablesDB(new Client().setEndpoint(endpoint).setProject(projectId).setKey(apiKey))
    : undefined;
}

function getDatabase() {
  if (!database) throw new Error('The Appwrite execution key was not attached to this request.');
  return database;
}

export { ID, Query };

export async function listRows(tableId, queries = []) {
  const result = await getDatabase().listRows({ databaseId: DATABASE_ID, tableId, queries, total: true });
  return result.rows ?? [];
}

export async function getRow(tableId, rowId) {
  return getDatabase().getRow({ databaseId: DATABASE_ID, tableId, rowId });
}

export async function createRow(tableId, data, rowId = ID.unique()) {
  return getDatabase().createRow({ databaseId: DATABASE_ID, tableId, rowId, data });
}

export async function updateRow(tableId, rowId, data) {
  return getDatabase().updateRow({ databaseId: DATABASE_ID, tableId, rowId, data });
}

export async function deleteRow(tableId, rowId) {
  return getDatabase().deleteRow({ databaseId: DATABASE_ID, tableId, rowId });
}

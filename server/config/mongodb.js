import { MongoClient } from 'mongodb';
import { HttpError } from '../middleware/httpError.js';

let client;
let connection;

export async function getMongoLabCollection() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new HttpError(503, 'MongoDB is not configured. Set MONGODB_URI in .env to enable the MongoDB lab.');
  }

  if (!client) {
    client = new MongoClient(uri, { serverSelectionTimeoutMS: 3000 });
  }
  if (!connection) {
    connection = client.connect().catch((error) => {
      client = undefined;
      connection = undefined;
      throw new HttpError(503, 'MongoDB is unavailable. Check MONGODB_URI and confirm the MongoDB service is running.');
    });
  }

  const connectedClient = await connection;
  return connectedClient.db().collection('lab_documents');
}

export async function closeMongoLabClient() {
  if (client) {
    const connectedClient = client;
    client = undefined;
    connection = undefined;
    await connectedClient.close();
  }
}

import { MongoClient } from 'mongodb';
import { config } from './env.js';
import { HttpError } from '../middleware/httpError.js';

let client;
let connection;
let indexesReady;

export async function getDriverLocationsCollection() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new HttpError(503, 'MongoDB is not configured. Set MONGODB_URI in .env to enable driver tracking.');
  }

  if (!client) {
    client = new MongoClient(uri, { serverSelectionTimeoutMS: 3000 });
  }
  if (!connection) {
    connection = client.connect().catch(() => {
      client = undefined;
      connection = undefined;
      indexesReady = undefined;
      throw new HttpError(503, 'MongoDB is unavailable. Check MONGODB_URI and confirm the MongoDB service is running.');
    });
  }

  const connectedClient = await connection;
  const collection = connectedClient.db().collection('driver_locations');
  if (!indexesReady) {
    const expireAfterSeconds = config.trackingRetentionDays * 24 * 60 * 60;
    indexesReady = (async () => {
      await Promise.all([
        collection.createIndex(
          { booking_id: 1, timestamp: -1 },
          { name: 'idx_driver_locations_booking_timestamp' },
        ),
        collection.createIndex(
          { driver_id: 1, timestamp: -1 },
          { name: 'idx_driver_locations_driver_timestamp' },
        ),
      ]);
      const indexes = await collection.listIndexes().toArray();
      const ttlIndex = indexes.find((index) => index.name === 'ttl_driver_locations_timestamp');
      if (!ttlIndex) {
        await collection.createIndex(
          { timestamp: 1 },
          { name: 'ttl_driver_locations_timestamp', expireAfterSeconds },
        );
      } else if (ttlIndex.expireAfterSeconds !== expireAfterSeconds) {
        await connectedClient.db().command({
          collMod: collection.collectionName,
          index: { name: ttlIndex.name, expireAfterSeconds },
        });
      }
    })().catch(() => {
      indexesReady = undefined;
      throw new HttpError(503, 'MongoDB tracking indexes could not be initialized.');
    });
  }
  await indexesReady;
  return collection;
}

export async function closeMongoClient() {
  if (client) {
    const connectedClient = client;
    client = undefined;
    connection = undefined;
    indexesReady = undefined;
    await connectedClient.close();
  }
}

import express from 'express';
import cors from 'cors';
import { MongoClient, ObjectId } from 'mongodb';
import 'dotenv/config';

const app = express();
const port = process.env.PORT || 8000;

// Middleware
app.use(cors());
app.use(express.json());

//Database connection
const client = new MongoClient(`mongodb://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@ac-izsufln-shard-00-00.heogdso.mongodb.net:27017,ac-izsufln-shard-00-01.heogdso.mongodb.net:27017,ac-izsufln-shard-00-02.heogdso.mongodb.net:27017/?ssl=true&replicaSet=atlas-qazjce-shard-0&authSource=admin`);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

const connectedClient = await connectToMongoDB();
const db = connectedClient.db('beardoo');
const usersCollection = db.collection('user');
const sercvicesCollection = db.collection('services');
const appointmentsCollection = db.collection('appointments');
const transactionsCollection = db.collection('transactions');

app.get('/', (req, res) => {
  res.send('Beardoo Boss is running');
});

//User Related APIs
app.get('/users', async (req, res) => {
    const cursor = usersCollection.find({});
    const result = await cursor.toArray();
    res.send(result);
});

//services Related APIs
app.get('/services', async (req, res) => {
    const cursor = sercvicesCollection.find({}).sort({ createdAt: -1 });
    const result = await cursor.toArray();
    res.send(result);
});

app.post('/services', async (req, res) => {
    const service = req.body;
    const result = await sercvicesCollection.insertOne(service);
    res.send(result);
});

app.patch('/services/:id', async (req, res) => {
    const id = req.params.id;
    const updatedService = req.body;
    const result = await sercvicesCollection.updateOne({ _id: new ObjectId(id) }, { $set: updatedService });
    res.send(result);
});

app.delete('/services/:id', async (req, res) => {
    const id = req.params.id;
    const result = await sercvicesCollection.deleteOne({ _id: new ObjectId(id) });
    res.send(result);
});

app.listen(port, () => {
  console.log(`Beardoo Boss is running on port ${port}`);
});
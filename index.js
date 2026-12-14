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
const servicesCollection = db.collection('services');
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
    
    const query = {};
    console.log(req.query);

       if (req.query.search) {
        query.name = {
            $regex: req.query.search,
            $options: 'i'
        };
    }

     if(req.query.category){
      query.category = req.query.category;
   }

      let sortOption = { createdAt: -1 };

    if (req.query.sort === 'high-to-low') {
        sortOption = { price: -1 };
    }
    else if (req.query.sort === 'low-to-high') {
        sortOption = { price: 1 };
    }

    const cursor = servicesCollection.find(query).sort(sortOption);
    const result = await cursor.toArray();
    res.send(result);
});

app.get('/services/:id', async (req, res) => {
    const id = req.params.id;
    const query = { _id: new ObjectId(id) };
    const result = await servicesCollection.findOne(query);
    res.send(result);
});

app.post('/services', async (req, res) => {
    const service = req.body;
    const result = await servicesCollection.insertOne(service);
    res.send(result);
});

app.patch('/services/:id', async (req, res) => {
    const id = req.params.id;
    const updatedService = req.body;
    const result = await servicesCollection.updateOne({ _id: new ObjectId(id) }, { $set: updatedService });
    res.send(result);
});

app.delete('/services/:id', async (req, res) => {
    const id = req.params.id;
    const result = await servicesCollection.deleteOne({ _id: new ObjectId(id) });
    res.send(result);
});


//appointments Related APIs
app.post('/appointments', async (req, res) => {
    const appointment = req.body;
    const result = await appointmentsCollection.insertOne(appointment);
    res.send(result);
});

app.get('/appointments', async (req, res) => {
    const cursor = appointmentsCollection.find({});
    const result = await cursor.toArray();
    res.send(result);
});

app.get('/appointments/:email', async (req, res) => {
    const email = req.params.email;
    const query = { userEmail: email };

    const result = await appointmentsCollection.find(query).toArray();

    res.send(result);
});

app.patch('/appointments/:id/status', async (req, res) => {
  const id = req.params.id;
  const { status } = req.body;

  const query = { _id: new ObjectId(id) };

  const updateDoc = {
    $set: {
      status: status,
    },
  };

  const result = await appointmentsCollection.updateOne(
    query,
    updateDoc
  );

  res.send(result);
});

app.get('/appointmentsid/:id', async (req, res) => {
  try {
    const id = req.params.id;

    console.log("Received ID:", id);

    const query = { _id: new ObjectId(id) };

    const result = await appointmentsCollection.findOne(query);

    console.log("Database Result:", result);

    res.send(result);
  } catch (error) {
    console.log(error);
    res.status(500).send({ message: "Something went wrong" });
  }
});

app.listen(port, () => {
  console.log(`Beardoo Boss is running on port ${port}`);
});
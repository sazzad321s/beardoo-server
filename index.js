import express from 'express';
import cors from 'cors';
import { MongoClient, ObjectId } from 'mongodb';
import 'dotenv/config';
import Stripe from 'stripe';
import { jwtVerify } from 'jose';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const jwtSecret = new TextEncoder().encode(process.env.JWT_SECRET);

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


const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).send({ message: "Unauthorized" });
  }

  try {
    const { payload } = await jwtVerify(token, jwtSecret, {
      algorithms: ["HS256"],
    });
    const user = await usersCollection.findOne({
      _id: new ObjectId(payload.sub),
    });

    if (!user) {
      return res.status(401).send({ message: "Unauthorized" });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).send({ message: "Unauthorized" });
  }
};

const verifyCustomer = async(req, res, next) => {
  if(req.user.role !== 'customer'){
    return res.status(403).send({ message: "Forbidden" });
  }
  next();
};

const verifyAdmin = async (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send({ message: "Forbidden" });
  }
  next();
};

app.get('/', (req, res) => {
  res.send('Beardoo Boss is running');
});

//User Related APIs
app.get('/users', verifyToken, verifyAdmin, async (req, res) => {
    const cursor = usersCollection.find({});
    const result = await cursor.toArray();
    res.send(result);
});

app.patch("/users/:id/block", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { isBlocked } = req.body;

    const result = await usersCollection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          isBlocked,
        },
      }
    );

    res.send(result);
  } catch (error) {
    res.status(500).send({ message: "Failed to update user" });
  }
});


app.patch("/users/:id", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, image, phone } = req.body;

    const result = await usersCollection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          name,
          image,
          phone,
        },
      }
    );

    res.send(result);
  } catch (error) {
    res.status(500).send({ message: "Failed to update user" });
  }
});


app.get("/users/count", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const totalUsers = await usersCollection.countDocuments();

    res.send({ totalUsers });
  } catch (error) {
    res.status(500).send({ message: "Failed to count users" });
  }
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

app.get('/services/:id', verifyToken, async (req, res) => {
    const id = req.params.id;
    const query = { _id: new ObjectId(id) };
    const result = await servicesCollection.findOne(query);
    res.send(result);
});

app.post('/services', verifyToken, verifyAdmin, async (req, res) => {
    const service = req.body;
    const result = await servicesCollection.insertOne(service);
    res.send(result);
});

app.patch('/services/:id', verifyToken, verifyAdmin, async (req, res) => {
    const id = req.params.id;
    const updatedService = req.body;
    const result = await servicesCollection.updateOne({ _id: new ObjectId(id) }, { $set: updatedService });
    res.send(result);
});

app.delete('/services/:id', verifyToken, verifyAdmin, async (req, res) => {
    const id = req.params.id;
    const result = await servicesCollection.deleteOne({ _id: new ObjectId(id) });
    res.send(result);
});


//appointments Related APIs
app.post('/appointments', verifyToken, verifyCustomer, async (req, res) => {
  try {
    const appointment = req.body;

    // Same customer cannot book same date and time
    const existingCustomerBooking = await appointmentsCollection.findOne({
      userId: appointment.userId,
      appointmentDate: appointment.appointmentDate,
      appointmentTime: appointment.appointmentTime,
      status: { $ne: "cancelled" },
    });

    if (existingCustomerBooking) {
      return res.status(409).send({
        success: false,
        message: "You already have an appointment at this time!",
      });
    }

    // Same service, date and time cannot be booked twice
    const existingBooking = await appointmentsCollection.findOne({
      serviceId: appointment.serviceId,
      appointmentDate: appointment.appointmentDate,
      appointmentTime: appointment.appointmentTime,
      status: { $ne: "cancelled" },
    });

    if (existingBooking) {
      return res.status(409).send({
        success: false,
        message: "This slot is already booked!",
      });
    }

    const result = await appointmentsCollection.insertOne(appointment);

    res.send({ success: true, result });

  } catch (error) {
    res.status(500).send({
      message: "Failed to book appointment",
    });
  }
});


app.get("/appointments/booked-slots", verifyToken, async (req, res) => {
  try {
    const { appointmentDate, serviceId } = req.query;

    const result = await appointmentsCollection
      .find({
        appointmentDate,
        serviceId,
        status: { $ne: "cancelled" },
      })
      .project({ appointmentTime: 1, _id: 0 })
      .toArray();

    res.send(result.map((item) => item.appointmentTime));
  } catch (error) {
    res.status(500).send({ message: "Failed to fetch booked slots" });
  }
});


app.get("/appointments/stats/:userId", verifyToken, async (req, res) => {
  try {
    const { userId } = req.params;

    const result = await appointmentsCollection
      .aggregate([
        { $match: { userId } },
        {
          $group: {
            _id: null,
            totalAppointments: { $sum: 1 },
            pendingAppointments: {
              $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
            },
            confirmedAppointments: {
              $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] },
            },
            cancelledAppointments: {
              $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
            },
          },
        },
      ])
      .toArray();

    res.send(
      result[0] || {
        totalAppointments: 0,
        pendingAppointments: 0,
        confirmedAppointments: 0,
        cancelledAppointments: 0,
      }
    );
  } catch (error) {
    res.status(500).send({ message: "Failed to fetch appointment stats" });
  }
});


app.get("/appointments/stats", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const result = await appointmentsCollection.aggregate([
      {
        $group: {
          _id: null,
          totalAppointments: { $sum: 1 },
          pendingAppointments: {
            $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
          },
          confirmedAppointments: {
            $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] },
          },
          cancelledAppointments: {
            $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
          },
        },
      },
    ]).toArray();

    res.send(result[0] || {
      totalAppointments: 0,
      pendingAppointments: 0,
      confirmedAppointments: 0,
      cancelledAppointments: 0,
    });
  } catch (error) {
    res.status(500).send({ message: "Failed to fetch appointment stats" });
  }
});

app.get('/appointments', verifyToken, verifyAdmin, async (req, res) => {
    const cursor = appointmentsCollection.find({});
    const result = await cursor.toArray();
    res.send(result);
});

app.get('/appointments/:email', verifyToken, async (req, res) => {
    const email = req.params.email;
    const query = { userEmail: email };

    const result = await appointmentsCollection.find(query).toArray();

    res.send(result);
});

app.patch('/appointments/:id/status', verifyToken, verifyAdmin, async (req, res) => {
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

app.get('/appointmentsid/:id', verifyToken, async (req, res) => {
  try {
    const id = req.params.id;

    console.log("Received ID:", id);

    const query = { _id: new ObjectId(id) };

    const result = await appointmentsCollection.findOne(query);

    

    res.send(result);
  } catch (error) {
    console.log(error);
    res.status(500).send({ message: "Something went wrong" });
  }
});

app.patch('/appointments/:id/cancel', verifyToken, async (req, res) => {
  try {
    const id = req.params.id;

    const query = { _id: new ObjectId(id) };

    const updateDoc = {
      $set: {
        status: "cancelled",
      },
    };

    const result = await appointmentsCollection.updateOne(
      query,
      updateDoc
    );

    res.send(result);
  } catch (error) {
    res.status(500).send({
      message: "Failed to cancel appointment",
    });
  }
});


app.delete('/appointments/:id', verifyToken, verifyCustomer, async (req, res) => {
    const id = req.params.id;
    const query = { _id: new ObjectId(id) };
    const result = await appointmentsCollection.deleteOne(query);
    res.send(result);
});


//transactions Related APIs
// Payments Related APIs
// Payments Related APIs

app.post("/payments/checkout-verify", verifyToken, async (req, res) => {
  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).send({
        success: false,
        message: "Session ID is required",
      });
    }

    const {
      id,
      status,
      payment_status,
      customer_email,
      metadata,
      payment_intent,
      amount_total,
      currency,
    } = await stripe.checkout.sessions.retrieve(sessionId);

    // 1. Check if payment is successful
    if (status === "complete" && payment_status === "paid") {

      // 2. Get Appointment ID and User ID from Metadata
      const appointmentId = metadata?.appointmentId;
      const userId = metadata?.userId;

      if (
        !appointmentId ||
        !userId ||
        !ObjectId.isValid(appointmentId)
      ) {
        return res.status(400).send({
          success: false,
          message: "Invalid appointment or user ID",
        });
      }

      // 3. Find Appointment
      const appointmentQuery = {
        _id: new ObjectId(appointmentId),
      };

      const appointment = await appointmentsCollection.findOne(
        appointmentQuery
      );

      if (!appointment) {
        return res.status(404).send({
          success: false,
          message: "Appointment not found",
        });
      }

      // 4. Check if Metadata User ID matches Appointment User ID
      if (String(appointment.userId) !== String(userId)) {
        return res.status(403).send({
          success: false,
          message: "User does not match appointment owner",
        });
      }

      // 5. Verify Payment Amount and Currency
      if (
        amount_total !== Math.round(appointment.price * 100) ||
        currency !== "bdt"
      ) {
        return res.status(400).send({
          success: false,
          message: "Payment amount or currency mismatch",
        });
      }

      // 6. Check if this is a used session
      const sessionQuery = {
        session_id: id,
      };

      const existingPayment = await transactionsCollection.findOne(
        sessionQuery
      );

      if (existingPayment) {

        // Ensure appointment is marked as paid
        await appointmentsCollection.updateOne(
          appointmentQuery,
          {
            $set: {
              paymentStatus: "paid",
            },
          }
        );

        return res.send({
          success: true,
          message: "Payment already verified",
        });
      }

      // 7. Create Transaction Document
      const payment = {
        session_id: id,
        payment_status,

        userId: appointment.userId,
        appointmentId: appointment._id,

        payment_intent,

        customerName: appointment.userName,
        customerEmail: appointment.userEmail || customer_email,

        serviceName: appointment.serviceName,
        appointmentDate: appointment.appointmentDate,

        amount: amount_total / 100,
        currency,

        payment_date: new Date(),
      };

      const result = await transactionsCollection.insertOne(payment);

      // 8. Update Appointment Payment Status
      const updatedDoc = {
        $set: {
          paymentStatus: "paid",
        },
      };

      const updateResult = await appointmentsCollection.updateOne(
        appointmentQuery,
        updatedDoc
      );

      res.send({
        success: true,
        message: "Payment verified successfully",
        result,
        updateResult,
      });

      return;
    }

    res.send({
      success: false,
      message: "Payment verification failed",
    });

  } catch (error) {
    console.error("Payment Verification Error:", error);

    res.status(500).send({
      success: false,
      message: "Something went wrong",
    });
  }
});

app.get("/transactions", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const cursor = transactionsCollection.find({});
    const result = await cursor.toArray();
    res.send(result);
  } catch (error) {
    console.error("Error fetching transactions:", error);
    res.status(500).send({
      success: false,
      message: "Something went wrong",
    });
  }
});


app.get("/transactions/total-collected", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const result = await transactionsCollection.aggregate([
      {
        $match: {
          payment_status: "paid",
          currency: "bdt",
        },
      },
      {
        $group: {
          _id: null,
          totalCollectedAmount: {
            $sum: "$amount",
          },
        },
      },
    ]).toArray();

    res.send({
      totalCollectedAmount: result[0]?.totalCollectedAmount || 0,
    });

  } catch (error) {
    console.error(error);

    res.status(500).send({
      message: "Failed to calculate total collected amount",
    });
  }
});

app.listen(port, () => {
  console.log(`Beardoo Boss is running on port ${port}`);
});

export default app;
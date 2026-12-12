import express from 'express';
import cors from 'cors';


const app = express();
const port = process.env.PORT || 8000;

// Middleware
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.send('Beardoo Boss is running');
});

app.listen(port, () => {
  console.log(`Beardoo Boss is running on port ${port}`);
});
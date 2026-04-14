import express from 'express';
import Stripe from 'stripe';
import { Pool } from 'pg';
import Redis from 'ioredis';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const redis = new Redis(process.env.REDIS_URL!);
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

const app = express();
app.post('/api/charge', async (req, res) => {
  const charge = await stripe.charges.create({ amount: 1000, currency: 'usd' });
  await pool.query('INSERT INTO charges (id, amount) VALUES ($1, $2)', [charge.id, charge.amount]);
  await redis.set(`charge:${charge.id}`, JSON.stringify(charge));
  res.json(charge);
});

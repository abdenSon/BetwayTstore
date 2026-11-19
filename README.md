# 🚀 BETTING APP BACKEND - DEPLOYMENT DOCUMENTATION

### 1. Project Overview
This is a betting platform backend API built with **Node.js (Express)**, **PostgreSQL Database**, and the **Safaricom Daraja API (STK Push)**. It includes modules for:
* Secure user registration and PIN hashing (`crypto`).
* Wallet management and bet placement using PostgreSQL transactions.
* Mobile money deposits via M-Pesa STK Push.
* Process management using **PM2**.

---

### 2. System Requirements on Hosting Server (VPS / Cloud)
Make sure the target hosting server has the following tools installed:
* **Node.js** (v18 or v26+)
* **PostgreSQL** Database Server
* **PM2** (Node.js Process Manager for 24/7 uptime)

---

### 3. Step-by-Step Deployment Guide

Run the following commands on your server terminal:

#### Step A: Clone or Copy Project Files
Navigate into your project folder:
```bash
cd betting-app

###Step B: Install Dependencies
​Install all required Node.js packages:

npm install

###Step C: Configure Environment Variables (.env)
​Create or edit the .env file on your server and update it with your live production credentials:


PORT=3000
DB_USER=postgres
DB_HOST=localhost
DB_DATABASE=betting_db
DB_PASSWORD=your_server_password
DB_PORT=5432

# Safaricom Daraja API (Production Live Credentials)
MPESA_CONSUMER_KEY=your_live_consumer_key
MPESA_CONSUMER_SECRET=your_live_consumer_secret
MPESA_SHORTCODE=your_paybill_or_buygoods
MPESA_PASSKEY=your_live_passkey
MPESA_CALLBACK_URL=[https://yourdomain.com/api/mpesa/callback](https://yourdomain.com/api/mpesa/callback)

###Step D: Setup PostgreSQL Database Tables
​Log into PostgreSQL and create your database and schema tables:

psql -U postgres

###Inside the psql prompt, run:

CREATE DATABASE betting_db;
\c betting_db;

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    phone VARCHAR(15) UNIQUE NOT NULL,
    pin VARCHAR(255) NOT NULL,
    balance DECIMAL(10, 2) DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bets (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id),
    match_name VARCHAR(255) NOT NULL,
    picked_odds DECIMAL(5, 2) NOT NULL,
    stake DECIMAL(10, 2) NOT NULL,
    potential_payout DECIMAL(10, 2) NOT NULL,
    status VARCHAR(50) DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
\q

###Step E: Start Server with PM2
​Launch your application so it runs continuously in the background:

pm2 start server.js --name "betting-api"
pm2 save
pm2 startup

###4. API Endpoints Reference

# 🚀 BETTING APP BACKEND - DEPLOYMENT DOCUMENTATION

### 1. Project Overview
This is a betting platform backend API built with **Node.js (Express)**, **PostgreSQL Database**, and the **Safaricom Daraja API (STK Push)**. It includes modules for:
* Secure user registration and PIN hashing (`crypto`).
* Wallet management and bet placement using PostgreSQL transactions.
* Mobile money deposits via M-Pesa STK Push.
* Process management using **PM2**.

---

### 2. System Requirements on Hosting Server (VPS / Cloud)
Make sure the target hosting server has the following tools installed:
* **Node.js** (v18 or v26+)
* **PostgreSQL** Database Server
* **PM2** (Node.js Process Manager for 24/7 uptime)

---

### 3. Step-by-Step Deployment Guide

Run the following commands on your server terminal:

#### Step A: Clone or Copy Project Files
Navigate into your project folder:
```bash
cd betting-app


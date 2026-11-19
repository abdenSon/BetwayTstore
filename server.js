const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const crypto = require('crypto');
const pool = require('./db');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.json());
app.use(cors());

// Helper function ya hashing PIN bila kutumia bcrypt
const hashPin = (pin) => {
    return new Promise((resolve, reject) => {
        const salt = crypto.randomBytes(16).toString('hex');
        crypto.scrypt(pin, salt, 64, (err, derivedKey) => {
            if (err) reject(err);
            resolve(`${salt}:${derivedKey.toString('hex')}`);
        });
    });
};

// Root route
app.get('/', (req, res) => {
    res.json({ status: "success", message: "Betting API Server is running live on Termux!" });
});

// 1. REGISTER USER ENDPOINT
app.post('/api/register', async (req, res) => {
    try {
        const { phone, pin } = req.body;
        if (!phone || !pin) {
            return res.status(400).json({ error: "Phone number and PIN are required" });
        }

        const hashedPin = await hashPin(pin);

        const newUser = await pool.query(
            'INSERT INTO users (phone, pin) VALUES ($1, $2) RETURNING id, phone, balance, created_at',
            [phone, hashedPin]
        );

        res.status(201).json({
            message: "User registered successfully",
            user: newUser.rows[0]
        });
    } catch (err) {
        if (err.code === '23505') {
            return res.status(400).json({ error: "Phone number already registered" });
        }
        console.error(err.message);
        res.status(500).json({ error: "Server error" });
    }
});

// 2. PLACE BET ENDPOINT
app.post('/api/bet', async (req, res) => {
    try {
        const { userId, matchName, odds, stake } = req.body;
        if (!userId || !matchName || !odds || !stake) {
            return res.status(400).json({ error: "All fields are required" });
        }

        // Angalia kama mteja ana pesa za kutosha kwenye wallet
        const userCheck = await pool.query('SELECT balance FROM users WHERE id = $1', [userId]);
        if (userCheck.rows.length === 0) {
            return res.status(404).json({ error: "User not found" });
        }

        const currentBalance = parseFloat(userCheck.rows[0].balance);
        if (currentBalance < stake) {
            return res.status(400).json({ error: "Insufficient balance in wallet"  });
        }

        const potentialPayout = stake * odds;

        // Anzisha transaction ya kukata pesa na kuweka bet
        await pool.query('BEGIN');
        await pool.query('UPDATE users SET balance = balance - $1 WHERE id = $2', [stake, userId]);
        
        const newBet = await pool.query(
            'INSERT INTO bets (user_id, match_name, picked_odds, stake, potential_payout) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [userId, matchName, odds, stake, potentialPayout]
        );
        
        await pool.query('COMMIT');

        res.status(201).json({
            message: "Bet placed successfully!",
            bet: newBet.rows[0]
        });

    } catch (err) {
        await pool.query('ROLLBACK');
        console.error(err.message);
        res.status(500).json({ error: "Server error" });
    }
});

const axios = require('axios');

// Helper ya kupata M-Pesa Access Token
const getMpesaAccessToken = async (req, res, next) => {
    const consumerKey = process.env.MPESA_CONSUMER_KEY;
    const consumerSecret = process.env.MPESA_CONSUMER_SECRET;
    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');

    try {
        const response = await axios.get('https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials', {
            headers: { Authorization: `Basic ${auth}` }
        });
        req.mpesaAccessToken = response.data.access_token;
        next();
    } catch (err) {
        console.error('M-Pesa Token Error:', err.response?.data || err.message);
        res.status(500).json({ error: "Failed to connect to M-Pesa API" });
    }
};

// 3. M-PESA STK PUSH DEPOSIT ENDPOINT
app.post('/api/deposit', getMpesaAccessToken, async (req, res) => {
    try {
        const { phone, amount, userId } = req.body;
        if (!phone || !amount || !userId) {
            return res.status(400).json({ error: "Phone, amount, and userId are required" });
        }

        const date = new Date();
        const timestamp = date.getFullYear() +
            String(date.getMonth() + 1).padStart(2, '0') +
            String(date.getDate()).padStart(2, '0') +
            String(date.getHours()).padStart(2, '0') +
            String(date.getMinutes()).padStart(2, '0') +
            String(date.getSeconds()).padStart(2, '0');

        const shortCode = process.env.MPESA_SHORTCODE;
        const passkey = process.env.MPESA_PASSKEY;
        const password = Buffer.from(shortCode + passkey + timestamp).toString('base64');

        // Format namba ya simu iwe 2547XXXXXXXX
        const formattedPhone = phone.startsWith('0') ? '254' + phone.slice(1) : phone;

        const stkResponse = await axios.post('https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest', {
            BusinessShortCode: shortCode,
            Password: password,
            Timestamp: timestamp,
            TransactionType: "CustomerPayBillOnline",
            Amount: amount,
            PartyA: formattedPhone,
            PartyB: shortCode,
            PhoneNumber: formattedPhone,
            CallBackURL: process.env.MPESA_CALLBACK_URL,
            AccountReference: "BettingApp",
            TransactionDesc: "Wallet Deposit"
        }, {
            headers: { Authorization: `Bearer ${req.mpesaAccessToken}` }
        });

        res.status(200).json({
            message: "STK Push sent successfully. Please check your phone to enter PIN.",
            resData: stkResponse.data
        });

    } catch (err) {
        console.error('STK Push Error:', err.response?.data || err.message);
        res.status(500).json({ error: "STK Push request failed" });
    }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server started successfully on port ${PORT}`);
});

// 4. GET USER PROFILE & WALLET BALANCE
app.get('/api/profile/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const user = await pool.query('SELECT id, phone, balance, created_at FROM users WHERE id = $1', [userId]);
        
        if (user.rows.length === 0) {
            return res.status(404).json({ error: "User not found" });
        }

        // Chukua historia ya bets na casino za huyu mteja
        const bets = await pool.query('SELECT * FROM bets WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5', [userId]);
        const casino = await pool.query('SELECT * FROM casino_bets WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5', [userId]);

        res.json({
            profile: user.rows[0],
            recent_sports_bets: bets.rows,
            recent_casino_games: casino.rows
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Server error" });
    }
});

// 5. CASINO GAME ENDPOINT (Mfano: Aviator / Crash au Dice Roll)
app.post('/api/casino/play', async (req, res) => {
    try {
        const { userId, gameName, stake } = req.body;
        if (!userId || !gameName || !stake) {
            return res.status(400).json({ error: "All fields are required" });
        }

        const userCheck = await pool.query('SELECT balance FROM users WHERE id = $1', [userId]);
        if (userCheck.rows.length === 0) return res.status(404).json({ error: "User not found" });

        const balance = parseFloat(userCheck.rows[0].balance);
        if (balance < stake) return res.status(400).json({ error: "Insufficient balance" });

        // Logic ya Casino: 50% ya kushinda au kupoteza (Random multiplier)
        const isWin = Math.random() > 0.5;
        const multiplier = isWin ? +(Math.random() * 2 + 1).toFixed(2) : 0; // Odds kati ya 1.0x na 3.0x au 0
        const payout = isWin ? stake * multiplier : 0;
        const result = isWin ? 'Win' : 'Loss';
        const netChange = payout - stake;

        await pool.query('BEGIN');
        // Kata stake kisha ongeza payout kama ameshinda
        await pool.query('UPDATE users SET balance = balance + $1 WHERE id = $2', [netChange, userId]);
        
        const casinoLog = await pool.query(
            'INSERT INTO casino_bets (user_id, game_name, bet_amount, payout, result) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [userId, gameName, stake, payout, result]
        );
        await pool.query('COMMIT');

        res.json({
            message: isWin ? `Congratulations! You won KES ${payout}` : "Oops! You lost this round.",
            game: casinoLog.rows[0],
            multiplier: multiplier
        });

    } catch (err) {
        await pool.query('ROLLBACK');
        console.error(err.message);
        res.status(500).json({ error: "Casino server error" });
    }
});

// Helper ya kuchagua Base URL ya Daraja (Sandbox vs Production)
const getMpesaBaseUrl = () => {
    return process.env.MPESA_ENV === 'production'
        ? 'https://api.safaricom.co.ke'
        : 'https://sandbox.safaricom.co.ke';
};

// Helper ya kupata M-Pesa Token (Reusable)
const fetchMpesaToken = async () => {
    const consumerKey = process.env.MPESA_CONSUMER_KEY;
    const consumerSecret = process.env.MPESA_CONSUMER_SECRET;
    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    const baseUrl = getMpesaBaseUrl();

    const response = await axios.get(
        `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
        { headers: { Authorization: `Basic ${auth}` } }
    );
    return response.data.access_token;
};

// 6. M-PESA STK CALLBACK ENDPOINT (Inapokea majibu ya malipo kutoka Safaricom)
app.post('/api/mpesa/callback', async (req, res) => {
    try {
        const callbackData = req.body?.Body?.stkCallback;
        if (!callbackData) {
            return res.status(400).json({ ResultCode: 1, ResultDesc: "Invalid callback payload" });
        }

        const resultCode = callbackData.ResultCode;

        // ResultCode === 0 inamaanisha malipo yamefanikiwa
        if (resultCode === 0) {
            const metadata = callbackData.CallbackMetadata?.Item || [];
            const amountObj = metadata.find(item => item.Name === 'Amount');
            const phoneObj = metadata.find(item => item.Name === 'PhoneNumber');

            const amount = amountObj ? parseFloat(amountObj.Value) : 0;
            const rawPhone = phoneObj ? String(phoneObj.Value) : '';
            const localPhone = rawPhone.startsWith('254') ? '0' + rawPhone.slice(3) : rawPhone;

            if (amount > 0 && (rawPhone || localPhone)) {
                await pool.query(
                    'UPDATE users SET balance = balance + $1 WHERE phone = $2 OR phone = $3',
                    [amount, localPhone, rawPhone]
                );
            }
        }

        // Safaricom inahitaji majibu ya haraka ya 200 OK
        res.status(200).json({ ResultCode: 0, ResultDesc: "Callback received successfully" });
    } catch (err) {
        console.error('M-Pesa Callback Error:', err.message);
        res.status(500).json({ ResultCode: 1, ResultDesc: "Callback processing error" });
    }
});

// 7. WITHDRAWAL ENDPOINT (M-Pesa B2C)
app.post('/api/withdraw', async (req, res) => {
    try {
        const { userId, phone, amount } = req.body;
        const withdrawAmount = parseFloat(amount);

        if (!userId || !phone || !withdrawAmount || withdrawAmount <= 0) {
            return res.status(400).json({ error: "Valid userId, phone, and amount are required" });
        }

        // Angalia salio la mtumiaji kwanza
        const userRes = await pool.query('SELECT balance FROM users WHERE id = $1', [userId]);
        if (userRes.rows.length === 0) {
            return res.status(404).json({ error: "User not found" });
        }

        const currentBalance = parseFloat(userRes.rows[0].balance);
        if (currentBalance < withdrawAmount) {
            return res.status(400).json({ error: "Insufficient balance for withdrawal" });
        }

        // Kata salio kwa transaction salama kabla ya kutuma ombi B2C
        await pool.query('BEGIN');
        await pool.query('UPDATE users SET balance = balance - $1 WHERE id = $2', [withdrawAmount, userId]);
        await pool.query('COMMIT');

        const formattedPhone = phone.startsWith('0') ? '254' + phone.slice(1) : phone;
        const token = await fetchMpesaToken();
        const baseUrl = getMpesaBaseUrl();

        const b2cResponse = await axios.post(
            `${baseUrl}/mpesa/b2c/v3/paymentrequest`,
            {
                OriginatorConversationID: `WD-${userId}-${Date.now()}`,
                InitiatorName: process.env.MPESA_INITIATOR_NAME,
                SecurityCredential: process.env.MPESA_SECURITY_CREDENTIAL,
                CommandID: "BusinessPayment",
                Amount: withdrawAmount,
                PartyA: process.env.MPESA_SHORTCODE,
                PartyB: formattedPhone,
                Remarks: "Betting Wallet Withdrawal",
                QueueTimeOutURL: process.env.MPESA_B2C_TIMEOUT_URL,
                ResultURL: process.env.MPESA_B2C_RESULT_URL,
                Occasion: "Withdrawal"
            },
            {
                headers: { Authorization: `Bearer ${token}` }
            }
        );

        res.status(200).json({
            message: "Withdrawal request submitted successfully.",
            data: b2cResponse.data
        });

    } catch (err) {
        try { await pool.query('ROLLBACK'); } catch (_) {}
        console.error('Withdrawal B2C Error:', err.response?.data || err.message);
        res.status(500).json({ error: "Withdrawal request failed" });
    }
});

// B2C Result & Timeout endpoints ili Safaricom isipate 404
app.post('/api/mpesa/b2c/result', (req, res) => {
    res.status(200).json({ ResultCode: 0, ResultDesc: "B2C result received" });
});

app.post('/api/mpesa/b2c/timeout', (req, res) => {
    res.status(200).json({ ResultCode: 0, ResultDesc: "B2C timeout received" });
});

const express = require('express');
const { ScanCommand, PutCommand } = require('@aws-sdk/lib-dynamodb');
const { v4: uuidv4 } = require('uuid');
const multer = require('multer');
const csvParser = require('csv-parser');
const { Readable } = require('stream');

const router = express.Router();
const docClient = require('../lib/dynamodb');
const TABLE = process.env.DYNAMODB_TABLE || 'Oski_Music_1';
const upload = multer({ storage: multer.memoryStorage() });

// GET /api/albums — full table scan
router.get('/albums', async (req, res) => {
  try {
    const result = await docClient.send(new ScanCommand({ TableName: TABLE }));
    res.json(result.Items || []);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch albums' });
  }
});

module.exports = router;

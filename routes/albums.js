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

// Validates album fields; returns error string or null
function validateAlbum({ Artist, Album_Title, Year, Rating, Tracks }) {
  if (!Artist || typeof Artist !== 'string' || !Artist.trim())
    return 'Artist is required';
  if (!Album_Title || typeof Album_Title !== 'string' || !Album_Title.trim())
    return 'Album_Title is required';
  const year = Number(Year);
  if (!Number.isInteger(year) || year < 1000 || year > 9999)
    return 'Year must be an integer between 1000 and 9999';
  const rating = Number(Rating);
  if (!Number.isInteger(rating) || rating < 0 || rating > 10)
    return 'Rating must be an integer between 0 and 10';
  if (Tracks !== undefined && !Array.isArray(Tracks))
    return 'Tracks must be an array';
  return null;
}

// POST /api/albums — save a single album
router.post('/albums', async (req, res) => {
  const error = validateAlbum(req.body);
  if (error) return res.status(400).json({ error });

  const item = {
    Album_ID: uuidv4(),
    Artist: req.body.Artist.trim(),
    Album_Title: req.body.Album_Title.trim(),
    Year: Number(req.body.Year),
    Rating: Number(req.body.Rating),
    Tracks: Array.isArray(req.body.Tracks) ? req.body.Tracks : []
  };

  try {
    await docClient.send(new PutCommand({ TableName: TABLE, Item: item }));
    res.status(201).json({ Album_ID: item.Album_ID });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save album' });
  }
});

module.exports = router;

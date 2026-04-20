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

// Maps raw row keys (any case) to canonical field names
function normalizeRow(row) {
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    const k = key.trim().toLowerCase();
    if (k === 'artist') out.Artist = value;
    else if (k === 'album_title') out.Album_Title = value;
    else if (k === 'year') out.Year = Number(value);
    else if (k === 'rating') out.Rating = Number(value);
    else if (k === 'tracks') {
      out.Tracks = typeof value === 'string'
        ? value.split('|').map(t => t.trim()).filter(Boolean)
        : (Array.isArray(value) ? value : []);
    }
  }
  return out;
}

// Shared bulk-insert logic used by both JSON and CSV import paths
async function insertRows(rows) {
  let inserted = 0;
  let skipped = 0;
  for (const raw of rows) {
    const normalized = normalizeRow(raw);
    const error = validateAlbum(normalized);
    if (error) { skipped++; continue; }
    const item = {
      Album_ID: uuidv4(),
      Artist: normalized.Artist.trim(),
      Album_Title: normalized.Album_Title.trim(),
      Year: Number(normalized.Year),
      Rating: Number(normalized.Rating),
      Tracks: Array.isArray(normalized.Tracks) ? normalized.Tracks : []
    };
    try {
      await docClient.send(new PutCommand({ TableName: TABLE, Item: item }));
      inserted++;
    } catch (err) {
      console.error(err);
      skipped++;
    }
  }
  return { inserted, skipped };
}

// POST /api/import — JSON array or CSV multipart file
router.post('/import', upload.single('file'), async (req, res) => {
  if (req.file) {
    let rows;
    try {
      rows = await parseCSV(req.file.buffer);
    } catch (err) {
      return res.status(400).json({ error: 'Failed to parse CSV' });
    }
    const result = await insertRows(rows);
    return res.json(result);
  }

  if (!Array.isArray(req.body)) {
    return res.status(400).json({ error: 'JSON body must be an array' });
  }

  const result = await insertRows(req.body);
  res.json(result);
});

function parseCSV(buffer) {
  return new Promise((resolve, reject) => {
    const results = [];
    const readable = new Readable();
    readable.push(buffer);
    readable.push(null);
    readable.pipe(csvParser())
      .on('data', row => results.push(row))
      .on('end', () => resolve(results))
      .on('error', reject);
  });
}

module.exports = router;

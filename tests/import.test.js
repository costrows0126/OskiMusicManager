const request = require('supertest');
const path = require('path');

jest.mock('../lib/dynamodb', () => ({ send: jest.fn() }));
const docClient = require('../lib/dynamodb');

const app = require('../server');

describe('POST /api/import (JSON)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('inserts all valid albums and returns inserted/skipped counts', async () => {
    docClient.send.mockResolvedValue({});

    const albums = [
      { Artist: 'Radiohead', Album_Title: 'OK Computer', Year: 1997, Rating: 10, Tracks: ['Airbag'] },
      { Artist: 'Boards of Canada', Album_Title: 'Music Has The Right To Children', Year: 1998, Rating: 9, Tracks: [] }
    ];

    const res = await request(app)
      .post('/api/import')
      .set('Content-Type', 'application/json')
      .send(albums);

    expect(res.status).toBe(200);
    expect(res.body.inserted).toBe(2);
    expect(res.body.skipped).toBe(0);
    expect(docClient.send).toHaveBeenCalledTimes(2);
  });

  it('skips invalid rows and reports count', async () => {
    docClient.send.mockResolvedValue({});

    const albums = [
      { Artist: 'Radiohead', Album_Title: 'OK Computer', Year: 1997, Rating: 10, Tracks: [] },
      { Artist: '', Album_Title: 'Bad Row', Year: 2000, Rating: 5, Tracks: [] }
    ];

    const res = await request(app)
      .post('/api/import')
      .set('Content-Type', 'application/json')
      .send(albums);

    expect(res.status).toBe(200);
    expect(res.body.inserted).toBe(1);
    expect(res.body.skipped).toBe(1);
  });

  it('normalizes case-insensitive header keys', async () => {
    docClient.send.mockResolvedValue({});

    const albums = [{ artist: 'Low', album_title: 'Trust', year: 2021, rating: 8, tracks: ['I Can Wait'] }];

    const res = await request(app)
      .post('/api/import')
      .set('Content-Type', 'application/json')
      .send(albums);

    expect(res.status).toBe(200);
    expect(res.body.inserted).toBe(1);
  });

  it('returns 400 when body is not an array', async () => {
    const res = await request(app)
      .post('/api/import')
      .set('Content-Type', 'application/json')
      .send({ Artist: 'Bad' });

    expect(res.status).toBe(400);
  });
});

describe('POST /api/import (CSV)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('parses CSV, inserts valid rows, and skips invalid rows', async () => {
    docClient.send.mockResolvedValue({});

    const res = await request(app)
      .post('/api/import')
      .attach('file', path.join(__dirname, 'fixtures/albums.csv'));

    expect(res.status).toBe(200);
    expect(res.body.inserted).toBe(2);
    expect(res.body.skipped).toBe(1);
    expect(docClient.send).toHaveBeenCalledTimes(2);
  });
});

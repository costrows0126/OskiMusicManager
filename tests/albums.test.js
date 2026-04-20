const request = require('supertest');

jest.mock('../lib/dynamodb', () => ({ send: jest.fn() }));
const docClient = require('../lib/dynamodb');

const app = require('../server');

describe('GET /api/albums', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns all albums from DynamoDB', async () => {
    docClient.send.mockResolvedValue({
      Items: [
        {
          Album_ID: 'abc-123',
          Artist: 'Radiohead',
          Album_Title: 'OK Computer',
          Year: 1997,
          Rating: 10,
          Tracks: ['Airbag', 'Paranoid Android']
        }
      ]
    });

    const res = await request(app).get('/api/albums');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].Artist).toBe('Radiohead');
  });

  it('returns empty array when DynamoDB has no items', async () => {
    docClient.send.mockResolvedValue({ Items: undefined });

    const res = await request(app).get('/api/albums');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('returns 500 when DynamoDB throws', async () => {
    docClient.send.mockRejectedValue(new Error('DynamoDB unavailable'));

    const res = await request(app).get('/api/albums');

    expect(res.status).toBe(500);
  });
});

describe('POST /api/albums', () => {
  beforeEach(() => jest.clearAllMocks());

  const valid = {
    Artist: 'Radiohead',
    Album_Title: 'OK Computer',
    Year: 1997,
    Rating: 10,
    Tracks: ['Airbag', 'Paranoid Android']
  };

  it('saves a valid album and returns 201 with Album_ID', async () => {
    docClient.send.mockResolvedValue({});

    const res = await request(app).post('/api/albums').send(valid);

    expect(res.status).toBe(201);
    expect(res.body.Album_ID).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
  });

  it('accepts album with empty Tracks array', async () => {
    docClient.send.mockResolvedValue({});
    const res = await request(app).post('/api/albums').send({ ...valid, Tracks: [] });
    expect(res.status).toBe(201);
  });

  it('accepts album with no Tracks field', async () => {
    docClient.send.mockResolvedValue({});
    const { Tracks, ...noTracks } = valid;
    const res = await request(app).post('/api/albums').send(noTracks);
    expect(res.status).toBe(201);
  });

  it('returns 400 when Artist is missing', async () => {
    const res = await request(app).post('/api/albums').send({ ...valid, Artist: '' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/artist/i);
  });

  it('returns 400 when Album_Title is missing', async () => {
    const res = await request(app).post('/api/albums').send({ ...valid, Album_Title: '   ' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/album_title/i);
  });

  it('returns 400 when Year is below 1000', async () => {
    const res = await request(app).post('/api/albums').send({ ...valid, Year: 999 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/year/i);
  });

  it('returns 400 when Year is above 9999', async () => {
    const res = await request(app).post('/api/albums').send({ ...valid, Year: 10000 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/year/i);
  });

  it('returns 400 when Rating is above 10', async () => {
    const res = await request(app).post('/api/albums').send({ ...valid, Rating: 11 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/rating/i);
  });

  it('returns 400 when Rating is a decimal', async () => {
    const res = await request(app).post('/api/albums').send({ ...valid, Rating: 7.5 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/rating/i);
  });

  it('returns 500 when DynamoDB throws', async () => {
    docClient.send.mockRejectedValue(new Error('DynamoDB error'));
    const res = await request(app).post('/api/albums').send(valid);
    expect(res.status).toBe(500);
  });

  it('returns 400 when Rating is below 0', async () => {
    const res = await request(app).post('/api/albums').send({ ...valid, Rating: -1 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/rating/i);
  });

  it('accepts Year at lower boundary (1000)', async () => {
    docClient.send.mockResolvedValue({});
    const res = await request(app).post('/api/albums').send({ ...valid, Year: 1000 });
    expect(res.status).toBe(201);
  });

  it('accepts Year at upper boundary (9999)', async () => {
    docClient.send.mockResolvedValue({});
    const res = await request(app).post('/api/albums').send({ ...valid, Year: 9999 });
    expect(res.status).toBe(201);
  });

  it('returns 400 when Tracks is not an array', async () => {
    const res = await request(app).post('/api/albums').send({ ...valid, Tracks: 'not-an-array' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/tracks/i);
  });
});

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

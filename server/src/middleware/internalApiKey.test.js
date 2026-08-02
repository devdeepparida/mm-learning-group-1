const internalApiKey = require('./internalApiKey');

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('internalApiKey middleware', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    process.env = { ...OLD_ENV };
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it('returns 500 if INTERNAL_API_KEY is not configured on the server', () => {
    delete process.env.INTERNAL_API_KEY;
    const req = { get: jest.fn().mockReturnValue('anything') };
    const res = mockRes();
    const next = jest.fn();

    internalApiKey(req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 401 when header is missing', () => {
    process.env.INTERNAL_API_KEY = 'secret';
    const req = { get: jest.fn().mockReturnValue(undefined) };
    const res = mockRes();
    const next = jest.fn();

    internalApiKey(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 401 when header does not match', () => {
    process.env.INTERNAL_API_KEY = 'secret';
    const req = { get: jest.fn().mockReturnValue('wrong') };
    const res = mockRes();
    const next = jest.fn();

    internalApiKey(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('calls next() when header matches', () => {
    process.env.INTERNAL_API_KEY = 'secret';
    const req = { get: jest.fn().mockReturnValue('secret') };
    const res = mockRes();
    const next = jest.fn();

    internalApiKey(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });
});

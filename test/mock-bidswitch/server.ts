import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';

const app = express();
app.use(express.json());

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface HistoryEntry {
  timestamp: string;
  method: string;
  path: string;
  query?: Record<string, unknown>;
  requestBody?: unknown;
  responseStatus: number;
  responseBody?: unknown;
  scenario?: string;
}

interface MockConfig {
  next_response: string;
  times: number;
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let history: HistoryEntry[] = [];
let config: MockConfig = { next_response: 'happy', times: 0 };

// ---------------------------------------------------------------------------
// Fixture helpers
// ---------------------------------------------------------------------------

function loadFixture(name: string): unknown {
  const filePath = path.join(__dirname, 'fixtures', `${name}.json`);
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw);
}

function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

// ---------------------------------------------------------------------------
// Scenario resolution
// ---------------------------------------------------------------------------

const SCENARIOS = ['happy', 'multi-bid', 'no-bid', 'below-floor', 'timeout', 'error-500', 'macros'] as const;
type Scenario = (typeof SCENARIOS)[number];

function resolveScenario(req: Request): string {
  const headerScenario = req.headers['x-mock-scenario'] as string | undefined;
  if (headerScenario) return headerScenario;

  if (config.times > 0) {
    const scenario = config.next_response;
    config.times--;
    if (config.times === 0) {
      config.next_response = 'happy';
    }
    return scenario;
  }

  return config.next_response || 'happy';
}

function randomInRange(min: number, max: number): number {
  return Math.round((Math.random() * (max - min) + min) * 100) / 100;
}

// ---------------------------------------------------------------------------
// POST /openrtb2 — main auction endpoint
// ---------------------------------------------------------------------------

app.post('/openrtb2', async (req: Request, res: Response) => {
  const body = req.body;

  // Validate required OpenRTB DOOH fields
  if (!body || !body.imp || !Array.isArray(body.imp) || body.imp.length === 0) {
    const entry: HistoryEntry = {
      timestamp: new Date().toISOString(),
      method: 'POST',
      path: '/openrtb2',
      requestBody: body,
      responseStatus: 400,
      responseBody: { error: 'Missing or invalid imp array' },
    };
    history.push(entry);
    res.status(400).json({ error: 'Missing or invalid imp array' });
    return;
  }

  if (!body.dooh) {
    const entry: HistoryEntry = {
      timestamp: new Date().toISOString(),
      method: 'POST',
      path: '/openrtb2',
      requestBody: body,
      responseStatus: 400,
      responseBody: { error: 'Missing dooh object' },
    };
    history.push(entry);
    res.status(400).json({ error: 'Missing dooh object' });
    return;
  }

  // Check for qty in imp or imp.video or imp.banner
  const hasQty = body.imp.some((imp: Record<string, unknown>) => imp.qty != null);
  if (!hasQty) {
    const entry: HistoryEntry = {
      timestamp: new Date().toISOString(),
      method: 'POST',
      path: '/openrtb2',
      requestBody: body,
      responseStatus: 400,
      responseBody: { error: 'Missing qty in impression' },
    };
    history.push(entry);
    res.status(400).json({ error: 'Missing qty in impression' });
    return;
  }

  const scenario = resolveScenario(req);

  // Handle error-500
  if (scenario === 'error-500') {
    const entry: HistoryEntry = {
      timestamp: new Date().toISOString(),
      method: 'POST',
      path: '/openrtb2',
      requestBody: body,
      responseStatus: 500,
      responseBody: { error: 'Internal Server Error' },
      scenario,
    };
    history.push(entry);
    res.status(500).json({ error: 'Internal Server Error' });
    return;
  }

  // Handle timeout
  if (scenario === 'timeout') {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const fixture = deepClone(loadFixture('no-bid')) as Record<string, unknown>;
    fixture.id = body.id;
    const entry: HistoryEntry = {
      timestamp: new Date().toISOString(),
      method: 'POST',
      path: '/openrtb2',
      requestBody: body,
      responseStatus: 204,
      responseBody: fixture,
      scenario,
    };
    history.push(entry);
    res.status(204).send();
    return;
  }

  // Map scenario to fixture
  let fixtureName: string;
  switch (scenario) {
    case 'multi-bid':
      fixtureName = 'bid-multiple';
      break;
    case 'no-bid':
      fixtureName = 'no-bid';
      break;
    case 'below-floor':
      fixtureName = 'bid-below-floor';
      break;
    case 'macros':
      fixtureName = 'macros';
      break;
    case 'random': {
      const pick = SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)];
      if (pick === 'timeout') {
        setTimeout(() => res.json({ id: body.id, seatbid: [] }), 5000);
        return;
      }
      if (pick === 'error-500') {
        res.status(500).json({ error: 'Random scenario: internal error' });
        return;
      }
      const fixtureMap: Record<string, string> = {
        'happy': 'bid-success', 'multi-bid': 'bid-multiple',
        'below-floor': 'bid-below-floor', 'no-bid': 'no-bid', 'macros': 'macros',
      };
      fixtureName = fixtureMap[pick] || 'bid-success';
      break;
    }
    case 'happy':
    default:
      fixtureName = 'bid-success';
      break;
  }

  const fixture = deepClone(loadFixture(fixtureName)) as Record<string, unknown>;
  fixture.id = body.id;

  // In happy mode, adjust price based on floor
  if (scenario === 'happy' || scenario === undefined) {
    const seatbid = fixture.seatbid as Array<{ bid: Array<{ price: number }> }>;
    if (seatbid && seatbid.length > 0) {
      const floor = body.imp[0]?.bidfloor ?? 0;
      for (const sb of seatbid) {
        for (const bid of sb.bid) {
          bid.price = floor + randomInRange(0.50, 3.00);
        }
      }
    }
  }

  const statusCode = (fixture.seatbid as unknown[])?.length > 0 ? 200 : 204;

  const entry: HistoryEntry = {
    timestamp: new Date().toISOString(),
    method: 'POST',
    path: '/openrtb2',
    requestBody: body,
    responseStatus: statusCode,
    responseBody: fixture,
    scenario,
  };
  history.push(entry);

  if (statusCode === 204) {
    res.status(204).send();
  } else {
    res.status(200).json(fixture);
  }
});

// ---------------------------------------------------------------------------
// POST /mock/configure — set next scenario
// ---------------------------------------------------------------------------

app.post('/mock/configure', (req: Request, res: Response) => {
  const { next_response, times } = req.body;
  if (!next_response || typeof times !== 'number') {
    res.status(400).json({ error: 'Required: next_response (string), times (number)' });
    return;
  }
  config = { next_response, times };
  res.json({ status: 'configured', config });
});

// ---------------------------------------------------------------------------
// GET /mock/history — return request audit log
// ---------------------------------------------------------------------------

app.get('/mock/history', (_req: Request, res: Response) => {
  res.json(history);
});

// ---------------------------------------------------------------------------
// POST /mock/burl — billing URL receiver
// ---------------------------------------------------------------------------

app.post('/mock/burl', (req: Request, res: Response) => {
  const entry: HistoryEntry = {
    timestamp: new Date().toISOString(),
    method: 'POST',
    path: '/mock/burl',
    query: req.query as Record<string, unknown>,
    requestBody: req.body,
    responseStatus: 200,
  };
  history.push(entry);
  res.status(200).json({ status: 'burl_received', query: req.query });
});

// ---------------------------------------------------------------------------
// POST /mock/nurl — win notice receiver
// ---------------------------------------------------------------------------

app.post('/mock/nurl', (req: Request, res: Response) => {
  const entry: HistoryEntry = {
    timestamp: new Date().toISOString(),
    method: 'POST',
    path: '/mock/nurl',
    query: req.query as Record<string, unknown>,
    requestBody: req.body,
    responseStatus: 200,
  };
  history.push(entry);
  res.status(200).json({ status: 'nurl_received', query: req.query });
});

// ---------------------------------------------------------------------------
// DELETE /mock/reset — clear all state
// ---------------------------------------------------------------------------

app.delete('/mock/reset', (_req: Request, res: Response) => {
  history = [];
  config = { next_response: 'happy', times: 0 };
  res.json({ status: 'reset' });
});

// ---------------------------------------------------------------------------
// GET /health
// ---------------------------------------------------------------------------

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

const PORT = process.env.PORT ?? 3001;

app.listen(PORT, () => {
  console.log(`Mock BidSwitch server listening on port ${PORT}`);
});

export default app;

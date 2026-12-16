import { GoogleAuth } from "google-auth-library";

export class CostsUnavailableError extends Error {}

/** Net cost (cost plus credits, before tax) per invoice month, e.g. { "2026-12": 41.5 }. */
export interface MonthlyCosts {
  currency: string;
  byMonth: Record<string, number>;
}

const TABLE_PATTERN = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+){2}$/;

export function billingConfigured(): boolean {
  return Boolean(process.env.BILLING_EXPORT_TABLE);
}

/** "202612" -> "2026-12" */
function toMonthKey(invoiceMonth: string): string {
  return `${invoiceMonth.slice(0, 4)}-${invoiceMonth.slice(4, 6)}`;
}

/** Builds the query. The table name comes from our own config but is still validated before use. */
export function buildCostQuery(table: string) {
  if (!TABLE_PATTERN.test(table)) throw new CostsUnavailableError("BILLING_EXPORT_TABLE must look like project.dataset.table");
  return `SELECT invoice.month AS month, currency,
  SUM(cost) + SUM(IFNULL((SELECT SUM(c.amount) FROM UNNEST(credits) AS c), 0)) AS total
FROM \`${table}\`
WHERE project.id = @project AND invoice.month >= @fromMonth
GROUP BY month, currency
ORDER BY month`;
}

interface QueryResponse {
  jobComplete?: boolean;
  rows?: { f: { v: string | null }[] }[];
}

export type AccessTokenProvider = () => Promise<string>;

const defaultToken: AccessTokenProvider = async () => {
  const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/bigquery"] });
  const token = await auth.getAccessToken();
  if (!token) throw new CostsUnavailableError("No Google credentials");
  return token;
};

/**
 * Reads actual spend from the Cloud Billing export in BigQuery. The runtime service account needs
 * "BigQuery Job User" on the project and "BigQuery Data Viewer" on the export dataset.
 */
export async function fetchMonthlyCosts(
  fromMonth: string,
  deps: { fetchImpl?: typeof fetch; token?: AccessTokenProvider } = {},
): Promise<MonthlyCosts> {
  const table = process.env.BILLING_EXPORT_TABLE;
  if (!table) throw new CostsUnavailableError("BILLING_EXPORT_TABLE is not set");
  const project = process.env.FUNDING_COST_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID;
  if (!project) throw new CostsUnavailableError("No project id for the cost query");
  const jobProject = table.split(".")[0];

  const fetchImpl = deps.fetchImpl ?? fetch;
  const accessToken = await (deps.token ?? defaultToken)();
  const response = await fetchImpl(`https://bigquery.googleapis.com/bigquery/v2/projects/${encodeURIComponent(jobProject)}/queries`, {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
    body: JSON.stringify({
      query: buildCostQuery(table),
      useLegacySql: false,
      parameterMode: "NAMED",
      queryParameters: [
        { name: "project", parameterType: { type: "STRING" }, parameterValue: { value: project } },
        { name: "fromMonth", parameterType: { type: "STRING" }, parameterValue: { value: fromMonth.replace("-", "") } },
      ],
      timeoutMs: 20_000,
      maximumBytesBilled: String(50 * 1024 * 1024),
    }),
    signal: AbortSignal.timeout(25_000),
  }).catch(() => {
    throw new CostsUnavailableError("BigQuery could not be reached");
  });
  if (!response.ok) throw new CostsUnavailableError(`BigQuery answered with status ${response.status}`);

  const data = (await response.json().catch(() => null)) as QueryResponse | null;
  if (!data || data.jobComplete === false) throw new CostsUnavailableError("The cost query did not finish in time");

  // Use the currency that carries the most cost; mixed currencies are not converted.
  const totals = new Map<string, Record<string, number>>();
  for (const row of data.rows ?? []) {
    const [month, currency, total] = row.f.map((cell) => cell.v);
    const amount = Number(total);
    if (!month || !currency || !Number.isFinite(amount)) continue;
    const byMonth = totals.get(currency) ?? {};
    byMonth[toMonthKey(month)] = Math.max(0, amount);
    totals.set(currency, byMonth);
  }
  const best = [...totals].sort(
    (a, b) => Object.values(b[1]).reduce((x, y) => x + y, 0) - Object.values(a[1]).reduce((x, y) => x + y, 0),
  )[0];
  return best ? { currency: best[0], byMonth: best[1] } : { currency: "DKK", byMonth: {} };
}

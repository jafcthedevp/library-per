/**
 * Cliente mínimo de la API de es.wikisource.org con las normas de Wikimedia:
 * peticiones en serie, pausa entre peticiones, `maxlag` y reintentos que respetan
 * `Retry-After` cuando el servidor pide esperar (429/503).
 */

const API_URL = "https://es.wikisource.org/w/api.php";
const DEFAULT_USER_AGENT =
  "library-classics-importer/0.1 (lector de clásicos de dominio público)";
const MIN_INTERVAL_MS = 1500;
const MAX_ATTEMPTS = 6;

export interface ParsedPage {
  /** Título final (después de seguir redirecciones). */
  page: string;
  revision: number;
  html: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export class WikisourceClient {
  private lastRequestAt = 0;

  constructor(
    private readonly userAgent = process.env.WIKISOURCE_USER_AGENT ??
      DEFAULT_USER_AGENT,
    private readonly log: (message: string) => void = () => {},
  ) {}

  async parse(page: string): Promise<ParsedPage> {
    const params = new URLSearchParams({
      action: "parse",
      page,
      prop: "text|revid",
      redirects: "1",
      format: "json",
      formatversion: "2",
      maxlag: "5",
    });

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      const wait = this.lastRequestAt + MIN_INTERVAL_MS - Date.now();
      if (wait > 0) await sleep(wait);
      this.lastRequestAt = Date.now();

      const response = await fetch(`${API_URL}?${params}`, {
        headers: {
          "User-Agent": this.userAgent,
          "Api-User-Agent": this.userAgent,
        },
      });

      if (response.status === 429 || response.status === 503) {
        const retryAfter = Number(response.headers.get("retry-after"));
        const delay =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? retryAfter * 1000
            : 10_000 * attempt;
        this.log(
          `  Wikisource pide esperar (${response.status}); reintento en ${Math.round(delay / 1000)} s`,
        );
        await sleep(delay);
        continue;
      }
      if (!response.ok) {
        throw new Error(
          `Wikisource respondió ${response.status} para "${page}"`,
        );
      }

      const body: unknown = await response.json();
      if (!isRecord(body))
        throw new Error(`Respuesta inesperada para "${page}"`);

      if (isRecord(body.error)) {
        if (body.error.code === "maxlag") {
          this.log("  Servidores de Wikimedia con demora; reintento en 10 s");
          await sleep(10_000);
          continue;
        }
        throw new Error(
          `Wikisource: ${String(body.error.code)} — ${String(body.error.info)} ("${page}")`,
        );
      }

      const parsed = body.parse;
      if (
        !isRecord(parsed) ||
        typeof parsed.title !== "string" ||
        typeof parsed.revid !== "number" ||
        typeof parsed.text !== "string"
      ) {
        throw new Error(`Respuesta sin texto para "${page}"`);
      }
      return { page: parsed.title, revision: parsed.revid, html: parsed.text };
    }

    throw new Error(
      `Wikisource siguió limitando las peticiones para "${page}"`,
    );
  }
}

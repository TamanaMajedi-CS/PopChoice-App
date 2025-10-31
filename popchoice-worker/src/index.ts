// src/index.ts

/** Worker environment variables */
export interface Env {
  // existing secrets
  OPENAI_API_KEY: string;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE: string;
  ADMIN_TOKEN: string;

  // NEW: TMDB v4 "API Read Access Token" (the long eyJ... token)
  TMDB_BEARER: string;
}

/** Minimal TMDB search response typing to satisfy TS */
type TMDBMovie = {
  id: number;
  title: string;
  poster_path?: string | null;
  release_date?: string | null;
};

type TMDBSearchResponse = {
  results?: TMDBMovie[];
};

/** CORS helper */
function corsJson(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "content-type, authorization",
      "access-control-allow-methods": "POST, OPTIONS",
    },
  });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    // Preflight
    if (req.method === "OPTIONS") return corsJson({ ok: true });

    // ---------- /poster ----------
    // Body: { title: string; year?: string|number }
    // Returns: { image: string | null, tmdbId?, title?, poster_path? }
    if (url.pathname === "/poster" && req.method === "POST") {
      try {
        const { title, year } = (await req.json()) as {
          title?: string;
          year?: string | number;
        };
        if (!title) return corsJson({ error: "title is required" }, 400);

        const q = encodeURIComponent(title);
        const y = year ? `&year=${encodeURIComponent(String(year))}` : "";

        const r = await fetch(
          `https://api.themoviedb.org/3/search/movie?query=${q}${y}`,
          {
            headers: {
              accept: "application/json",
              // Use the v4 "API Read Access Token" (long eyJ... value)
              Authorization: `Bearer ${env.TMDB_BEARER}`,
            },
          }
        );

        if (!r.ok) {
          const text = await r.text();
          return corsJson(
            { error: "tmdb error", status: r.status, detail: text },
            r.status
          );
        }

        // ✅ Cast the JSON to a typed shape so .results is known to exist
        const data = (await r.json()) as TMDBSearchResponse;
        const movie: TMDBMovie | undefined =
          data.results && data.results.length ? data.results[0] : undefined;

        const poster_path = movie?.poster_path ?? null;
        if (!poster_path) {
          return corsJson({ image: null, message: "No poster found" }, 404);
        }

        const image = `https://image.tmdb.org/t/p/w500${poster_path}`;
        return corsJson({
          image,
          tmdbId: movie!.id,
          title: movie!.title,
          poster_path,
        });
      } catch (e: any) {
        return corsJson({ error: e?.message || "unknown error" }, 500);
      }
    }

    // ---------- /embed ----------
    if (url.pathname === "/embed" && req.method === "POST") {
      const { text } = (await req.json()) as { text: string };
      const r = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ model: "text-embedding-3-small", input: text }),
      });
      const data = (await r.json()) as any;
      return corsJson({ embedding: data?.data?.[0]?.embedding ?? [] });
    }

    // ---------- /explain ----------
    if (url.pathname === "/explain" && req.method === "POST") {
      const { answers, movie } = (await req.json()) as {
        answers: string;
        movie: { title: string; release_year: string; content: string };
      };

      const prompt = `User vibe:
${answers}

Movie:
${movie.title} (${movie.release_year}) - ${movie.content}

In 1–2 friendly sentences, explain why this pick fits. Avoid spoilers.`;

      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: "You are PopChoice, concise and upbeat." },
            { role: "user", content: prompt },
          ],
          temperature: 0.7,
        }),
      });

      const data = (await r.json()) as any;
      const explanation = data?.choices?.[0]?.message?.content?.trim() ?? "";
      return corsJson({ explanation });
    }

    return new Response("Not found", { status: 404 });
  },
};

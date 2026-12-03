// Helpers shared by the Cloudflare Pages Functions in `functions/`, which are
// the only server code on an otherwise static site.

// The slice of Pages' event context the handlers use. Declared here instead of
// pulling in the Cloudflare types package for two fields.
export type PagesContext = {
	request: Request;
	env: {
		// Serves the site's static files, which is where the data lives.
		ASSETS: { fetch: (request: Request) => Promise<Response> };
	};
};

export async function fetchAssetJson<T>(context: PagesContext, path: string) {
	const assetUrl = new URL(path, context.request.url);
	const response = await context.env.ASSETS.fetch(new Request(assetUrl));
	if (!response.ok) {
		throw new Error(`${path} answered HTTP ${String(response.status)}`);
	}
	return (await response.json()) as T;
}

/**
 * A Markdown answer that any origin may read. A good answer can be cached for
 * `cacheSeconds`; an error should not stick, so it gets none.
 */
export function markdownResponse(
	body: string,
	status: number,
	cacheSeconds = 0,
) {
	return new Response(body, {
		status,
		headers: {
			"Content-Type": "text/markdown; charset=utf-8",
			"Cache-Control":
				cacheSeconds > 0
					? `public, max-age=${String(cacheSeconds)}`
					: "no-store",
			"Access-Control-Allow-Origin": "*",
			"X-Robots-Tag": "noindex",
		},
	});
}

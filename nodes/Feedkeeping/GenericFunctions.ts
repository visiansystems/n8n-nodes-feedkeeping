import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

export const DEFAULT_BASE_URL = 'https://feedkeeping.com/api';

/**
 * A multipart/form-data body built by hand, so the package needs no form-data dependency
 * and sends the same bytes on every n8n version.
 */
export class MultipartBody {
	private readonly boundary = `----n8nFeedkeeping${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;

	private readonly parts: Buffer[] = [];

	get contentType(): string {
		return `multipart/form-data; boundary=${this.boundary}`;
	}

	field(name: string, value: string): this {
		this.parts.push(
			Buffer.from(
				`--${this.boundary}\r\nContent-Disposition: form-data; name="${escapeQuotes(name)}"\r\n\r\n${value}\r\n`,
				'utf8',
			),
		);
		return this;
	}

	file(name: string, data: Buffer, fileName: string, mimeType: string): this {
		this.parts.push(
			Buffer.from(
				`--${this.boundary}\r\nContent-Disposition: form-data; name="${escapeQuotes(name)}"; filename="${escapeQuotes(fileName)}"\r\nContent-Type: ${mimeType || 'application/octet-stream'}\r\n\r\n`,
				'utf8',
			),
			data,
			Buffer.from('\r\n', 'utf8'),
		);
		return this;
	}

	toBuffer(): Buffer {
		return Buffer.concat([...this.parts, Buffer.from(`--${this.boundary}--\r\n`, 'utf8')]);
	}
}

function escapeQuotes(value: string): string {
	return value.replace(/[\r\n"]/g, (c) => (c === '"' ? '%22' : ' '));
}

type FeedkeepingContext = IExecuteFunctions | ILoadOptionsFunctions;

interface FeedkeepingErrorBody {
	error?: { code?: string; message?: string };
}

/**
 * Calls the Feedkeeping REST API with the node's credential.
 * The API answers errors as {"error":{"code","message"}}; that message is what the user sees.
 */
export async function feedkeepingApiRequest(
	this: FeedkeepingContext,
	method: IHttpRequestMethods,
	endpoint: string,
	body?: IDataObject | MultipartBody,
	qs: IDataObject = {},
	itemIndex?: number,
): Promise<IDataObject> {
	const credentials = await this.getCredentials('feedkeepingApi');
	const baseUrl = ((credentials.baseUrl as string) || DEFAULT_BASE_URL).replace(/\/+$/, '');

	const options: IHttpRequestOptions = {
		method,
		url: `${baseUrl}${endpoint}`,
		qs,
		returnFullResponse: true,
		ignoreHttpStatusErrors: true,
	};
	if (body instanceof MultipartBody) {
		options.body = body.toBuffer();
		options.headers = { 'Content-Type': body.contentType, Accept: 'application/json' };
	} else {
		options.json = true;
		if (body !== undefined) options.body = body;
	}

	let response: { statusCode: number; body: unknown };
	try {
		response = (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'feedkeepingApi',
			options,
		)) as { statusCode: number; body: unknown };
	} catch (error) {
		// Network failures (DNS, refused connection, timeout) never reach the API.
		throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex });
	}

	let data = response.body;
	if (typeof data === 'string') {
		try {
			data = JSON.parse(data);
		} catch {
			// Not JSON: keep the text for the error message below.
		}
	}

	if (response.statusCode >= 400) {
		const apiError = (data as FeedkeepingErrorBody)?.error;
		const message =
			apiError?.message ??
			(typeof data === 'string' && data ? data.slice(0, 300) : `HTTP ${response.statusCode}`);
		throw new NodeApiError(
			this.getNode(),
			{ ...(typeof data === 'object' && data ? (data as JsonObject) : {}) },
			{
				message,
				description: apiError?.code ? `Feedkeeping error code: ${apiError.code}` : undefined,
				httpCode: String(response.statusCode),
				itemIndex,
			},
		);
	}

	return (data ?? {}) as IDataObject;
}

/** Turns a date-time from n8n into ISO 8601 with an offset, reading zone-less values in the workflow's time zone. */
export function toIsoDateTime(value: string, timeZone: string): string {
	const trimmed = value.trim();
	if (/(Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) return new Date(trimmed).toISOString();

	const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/.exec(
		trimmed,
	);
	if (!match) return trimmed; // Let the API reject it with its own message.

	const [, y, mo, d, h = '00', mi = '00', s = '00'] = match;
	const asUtc = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
	// Offset of the time zone at that moment: format the instant there and compare.
	const offsetAt = (instant: number) => {
		const parts = new Intl.DateTimeFormat('en-US', {
			timeZone,
			hourCycle: 'h23',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
		}).formatToParts(new Date(instant));
		const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
		return (
			Date.UTC(
				get('year'),
				get('month') - 1,
				get('day'),
				get('hour'),
				get('minute'),
				get('second'),
			) - instant
		);
	};
	let instant = asUtc - offsetAt(asUtc);
	instant = asUtc - offsetAt(instant); // Second pass settles daylight-saving edges.
	return new Date(instant).toISOString();
}

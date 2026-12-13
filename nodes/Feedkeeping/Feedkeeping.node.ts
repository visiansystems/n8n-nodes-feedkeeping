import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { postFields, postOperations } from './descriptions/PostDescription';
import { profileFields, profileOperations } from './descriptions/ProfileDescription';
import { feedkeepingApiRequest, MultipartBody, toIsoDateTime } from './GenericFunctions';

// Programmatic style: Post → Create uploads the input item's binary files as multipart/form-data,
// which declarative routing can't assemble from several binary fields.
export class Feedkeeping implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Feedkeeping',
		name: 'feedkeeping',
		icon: { light: 'file:feedkeeping.svg', dark: 'file:feedkeeping.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Publish video, images and text to TikTok, Instagram, YouTube, LinkedIn, X and more with Feedkeeping',
		defaults: { name: 'Feedkeeping' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'feedkeepingApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Post', value: 'post' },
					{ name: 'Profile', value: 'profile' },
				],
				default: 'post',
			},
			...postOperations,
			...postFields,
			...profileOperations,
			...profileFields,
		],
	};

	methods = {
		loadOptions: {
			async getProfiles(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const response = await feedkeepingApiRequest.call(this, 'GET', '/v1/profiles');
				const profiles = (response.data as IDataObject[]) ?? [];
				return profiles.map((profile) => {
					const accounts = (profile.accounts as IDataObject[]) ?? [];
					const networks = [...new Set(accounts.map((a) => a.platform as string))];
					return {
						name: `${(profile.name as string) || (profile.slug as string)} (${profile.slug as string})`,
						value: profile.slug as string,
						description: networks.length ? networks.join(', ') : 'No accounts connected yet',
					};
				});
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				let result: IDataObject | IDataObject[];

				if (resource === 'post') {
					if (operation === 'create') {
						result = await createPost.call(this, i);
					} else if (operation === 'get') {
						const postId = (this.getNodeParameter('postId', i) as string).trim();
						result = await feedkeepingApiRequest.call(
							this,
							'GET',
							`/v1/posts/${encodeURIComponent(postId)}`,
							undefined,
							{},
							i,
						);
					} else if (operation === 'getAll') {
						const returnAll = this.getNodeParameter('returnAll', i) as boolean;
						const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
						// The API has no paging: it returns up to 200 of the newest posts.
						const qs: IDataObject = {
							limit: returnAll ? 200 : (this.getNodeParameter('limit', i) as number),
						};
						if (filters.status) qs.status = filters.status;
						const response = await feedkeepingApiRequest.call(
							this,
							'GET',
							'/v1/posts',
							undefined,
							qs,
							i,
						);
						result = (response.data as IDataObject[]) ?? [];
					} else if (operation === 'cancel') {
						const postId = (this.getNodeParameter('postId', i) as string).trim();
						result = await feedkeepingApiRequest.call(
							this,
							'DELETE',
							`/v1/posts/${encodeURIComponent(postId)}`,
							undefined,
							{},
							i,
						);
					} else {
						throw new NodeOperationError(this.getNode(), `Unknown operation: ${operation}`, {
							itemIndex: i,
						});
					}
				} else if (resource === 'profile') {
					if (operation === 'getAll') {
						const response = await feedkeepingApiRequest.call(
							this,
							'GET',
							'/v1/profiles',
							undefined,
							{},
							i,
						);
						let profiles = (response.data as IDataObject[]) ?? [];
						if (!(this.getNodeParameter('returnAll', i) as boolean)) {
							profiles = profiles.slice(0, this.getNodeParameter('limit', i) as number);
						}
						result = profiles;
					} else if (operation === 'create') {
						const body: IDataObject = { slug: (this.getNodeParameter('slug', i) as string).trim() };
						const name = (this.getNodeParameter('name', i, '') as string).trim();
						if (name) body.name = name;
						result = await feedkeepingApiRequest.call(this, 'POST', '/v1/profiles', body, {}, i);
					} else {
						throw new NodeOperationError(this.getNode(), `Unknown operation: ${operation}`, {
							itemIndex: i,
						});
					}
				} else {
					throw new NodeOperationError(this.getNode(), `Unknown resource: ${resource}`, {
						itemIndex: i,
					});
				}

				const executionData = this.helpers.constructExecutionMetaData(
					this.helpers.returnJsonArray(result),
					{ itemData: { item: i } },
				);
				returnData.push(...executionData);
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				if (error instanceof NodeApiError) {
					throw new NodeApiError(this.getNode(), error as unknown as JsonObject, { itemIndex: i });
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}

async function createPost(this: IExecuteFunctions, i: number): Promise<IDataObject> {
	const profile = ((this.getNodeParameter('profile', i) as string) || 'default').trim();
	const platforms = this.getNodeParameter('platforms', i) as string[];
	const caption = this.getNodeParameter('caption', i, '') as string;
	const attachMedia = this.getNodeParameter('attachMedia', i, false) as boolean;
	const additional = this.getNodeParameter('additionalFields', i, {}) as IDataObject;

	if (!platforms?.length) {
		throw new NodeOperationError(this.getNode(), 'Choose at least one network', { itemIndex: i });
	}

	let networkOptions: IDataObject | undefined;
	if (additional.options !== undefined && additional.options !== '') {
		const raw = additional.options;
		if (typeof raw === 'string') {
			try {
				networkOptions = JSON.parse(raw) as IDataObject;
			} catch {
				throw new NodeOperationError(this.getNode(), 'Network Options must be valid JSON', {
					itemIndex: i,
				});
			}
		} else {
			networkOptions = raw as IDataObject;
		}
		if (
			typeof networkOptions !== 'object' ||
			networkOptions === null ||
			Array.isArray(networkOptions)
		) {
			throw new NodeOperationError(
				this.getNode(),
				'Network Options must be a JSON object keyed by network, e.g. {"youtube": {"privacy_status": "unlisted"}}',
				{ itemIndex: i },
			);
		}
		if (!Object.keys(networkOptions).length) networkOptions = undefined;
	}

	const scheduledAt = additional.scheduledAt
		? toIsoDateTime(String(additional.scheduledAt), this.getTimezone())
		: undefined;
	const title = (additional.title as string) || undefined;
	const qs: IDataObject = additional.async ? { async: '1' } : {};

	if (!attachMedia) {
		const body: IDataObject = { profile, platforms, caption };
		if (title) body.title = title;
		if (scheduledAt) body.scheduled_at = scheduledAt;
		if (networkOptions) body.options = networkOptions;
		if (additional.draft) body.draft = true;
		if (additional.requireApproval) body.require_approval = true;
		return await feedkeepingApiRequest.call(this, 'POST', '/v1/posts', body, qs, i);
	}

	const fieldNames = (this.getNodeParameter('binaryPropertyName', i) as string)
		.split(',')
		.map((name) => name.trim())
		.filter(Boolean);
	if (!fieldNames.length) {
		throw new NodeOperationError(this.getNode(), 'Enter at least one input binary field', {
			itemIndex: i,
		});
	}

	const form = new MultipartBody();
	form.field('profile', profile);
	for (const platform of platforms) form.field('platforms[]', platform);
	if (caption) form.field('caption', caption);
	if (title) form.field('title', title);
	if (scheduledAt) form.field('scheduled_at', scheduledAt);
	if (networkOptions) form.field('options', JSON.stringify(networkOptions));
	if (additional.draft) form.field('draft', 'true');
	if (additional.requireApproval) form.field('require_approval', 'true');

	for (const fieldName of fieldNames) {
		const binary = this.helpers.assertBinaryData(i, fieldName);
		const data = await this.helpers.getBinaryDataBuffer(i, fieldName);
		const fileName =
			binary.fileName || `${fieldName}${binary.fileExtension ? `.${binary.fileExtension}` : ''}`;
		form.file('media[]', data, fileName, binary.mimeType);
	}

	return await feedkeepingApiRequest.call(this, 'POST', '/v1/posts', form, qs, i);
}

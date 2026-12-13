import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

/**
 * Networks Feedkeeping publishes to: the Platform enum in https://feedkeeping.com/openapi.json
 * (components.schemas.Platform). Keep this list in step with it.
 */
export const PLATFORM_OPTIONS: INodePropertyOptions[] = [
	{ name: 'Bluesky', value: 'bluesky' },
	{ name: 'Dev.to', value: 'devto' },
	{ name: 'Discord', value: 'discord' },
	{ name: 'Facebook', value: 'facebook' },
	{ name: 'Google Business', value: 'google-business' },
	{ name: 'Hashnode', value: 'hashnode' },
	{ name: 'Instagram', value: 'instagram' },
	{ name: 'LinkedIn', value: 'linkedin' },
	{ name: 'Mastodon', value: 'mastodon' },
	{ name: 'Pinterest', value: 'pinterest' },
	{ name: 'Reddit', value: 'reddit' },
	{ name: 'Slack', value: 'slack' },
	{ name: 'Telegram', value: 'telegram' },
	{ name: 'Threads', value: 'threads' },
	{ name: 'TikTok', value: 'tiktok' },
	{ name: 'X', value: 'x' },
	{ name: 'YouTube', value: 'youtube' },
];

const show = (operation: string[]) => ({ show: { resource: ['post'], operation } });

export const postOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['post'] } },
		options: [
			{
				name: 'Cancel',
				value: 'cancel',
				description: 'Cancel a scheduled post',
				action: 'Cancel a scheduled post',
			},
			{
				name: 'Create',
				value: 'create',
				description: 'Publish or schedule a post to one or more networks',
				action: 'Create a post',
			},
			{
				name: 'Get',
				value: 'get',
				description: "Get a post and each network's result",
				action: 'Get a post',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many posts, newest first',
				action: 'Get many posts',
			},
		],
		default: 'create',
	},
];

export const postFields: INodeProperties[] = [
	/* -------------------------------------------------------------------------- */
	/*                                 post:create                                */
	/* -------------------------------------------------------------------------- */
	{
		displayName: 'Profile Name or ID',
		name: 'profile',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getProfiles' },
		required: true,
		default: 'default',
		displayOptions: show(['create']),
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		hint: 'The profile (brand) to post from. The ID is its slug, e.g. default.',
	},
	{
		displayName: 'Networks',
		name: 'platforms',
		type: 'multiOptions',
		options: PLATFORM_OPTIONS,
		required: true,
		default: [],
		displayOptions: show(['create']),
		description: 'Networks to publish to. Each must be connected to the profile.',
	},
	{
		displayName: 'Caption',
		name: 'caption',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		displayOptions: show(['create']),
		description: 'Post text. Required unless media is attached.',
	},
	{
		displayName: 'Attach Media',
		name: 'attachMedia',
		type: 'boolean',
		default: false,
		displayOptions: show(['create']),
		description:
			'Whether to upload files from the input item: one video, up to 20 images (a carousel), or a document',
	},
	{
		displayName: 'Input Binary Fields',
		name: 'binaryPropertyName',
		type: 'string',
		required: true,
		default: 'data',
		displayOptions: { show: { resource: ['post'], operation: ['create'], attachMedia: [true] } },
		hint: 'Separate several fields with commas, e.g. data, image2',
		description:
			'Names of the binary fields on the input item that hold the files to upload, separated by commas',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(['create']),
		options: [
			{
				displayName: 'Draft',
				name: 'draft',
				type: 'boolean',
				default: false,
				description:
					'Whether to save the post as a draft for the owner in the dashboard instead of publishing it',
			},
			{
				displayName: 'Network Options (JSON)',
				name: 'options',
				type: 'json',
				default: '{}',
				description:
					'Per-network options keyed by network, e.g. {"youtube": {"privacy_status": "unlisted"}}. See <a href="https://feedkeeping.com/docs#per-network-fields">per-network fields</a>.',
			},
			{
				displayName: 'Require Approval',
				name: 'requireApproval',
				type: 'boolean',
				default: false,
				description:
					'Whether to hold the post until the owner approves it in the dashboard. The node then returns the approval ID instead of the post.',
			},
			{
				displayName: 'Return Immediately',
				name: 'async',
				type: 'boolean',
				default: false,
				description:
					'Whether to return as soon as the post is accepted instead of waiting for every network to answer. Use Post → Get later to read the results.',
			},
			{
				displayName: 'Schedule For',
				name: 'scheduledAt',
				type: 'dateTime',
				default: '',
				description:
					"When to publish. Leave empty to publish now. Times without a time zone use the workflow's time zone.",
			},
			{
				displayName: 'Title',
				name: 'title',
				type: 'string',
				default: '',
				description:
					'Title for networks that use one (YouTube, Pinterest, Reddit, Dev.to). Defaults to the caption.',
			},
		],
	},

	/* -------------------------------------------------------------------------- */
	/*                            post:get, post:cancel                           */
	/* -------------------------------------------------------------------------- */
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'post_d4e0e44bd1aa49938089',
		displayOptions: show(['get', 'cancel']),
		description: 'The ID of the post, as returned when it was created',
	},

	/* -------------------------------------------------------------------------- */
	/*                                 post:getAll                                */
	/* -------------------------------------------------------------------------- */
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		displayOptions: show(['getAll']),
		description: 'Whether to return all results or only up to a given limit',
		hint: 'Feedkeeping returns at most the 200 newest posts',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 200 },
		default: 50,
		displayOptions: { show: { resource: ['post'], operation: ['getAll'], returnAll: [false] } },
		description: 'Max number of results to return',
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(['getAll']),
		options: [
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'published',
				options: [
					{ name: 'Cancelled', value: 'cancelled' },
					{ name: 'Failed', value: 'failed' },
					{ name: 'Partial', value: 'partial' },
					{ name: 'Published', value: 'published' },
					{ name: 'Publishing', value: 'publishing' },
					{ name: 'Queued', value: 'queued' },
					{ name: 'Scheduled', value: 'scheduled' },
				],
				description: 'Only return posts with this status',
			},
		],
	},
];

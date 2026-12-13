import type { INodeProperties } from 'n8n-workflow';

const show = (operation: string[]) => ({ show: { resource: ['profile'], operation } });

export const profileOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['profile'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description:
					'Create a profile (a brand). Connect its social accounts afterwards in the dashboard.',
				action: 'Create a profile',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many profiles (brands) and their connected accounts',
				action: 'Get many profiles',
			},
		],
		default: 'getAll',
	},
];

export const profileFields: INodeProperties[] = [
	{
		displayName: 'Slug',
		name: 'slug',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'acme',
		displayOptions: show(['create']),
		description:
			'Short ID used as "profile" when posting: lowercase letters, digits, - and _, up to 48 characters',
	},
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		default: '',
		placeholder: 'Acme Inc.',
		displayOptions: show(['create']),
		description: 'Display name of the profile. Defaults to the slug.',
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: true,
		displayOptions: show(['getAll']),
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		displayOptions: { show: { resource: ['profile'], operation: ['getAll'], returnAll: [false] } },
		description: 'Max number of results to return',
	},
];

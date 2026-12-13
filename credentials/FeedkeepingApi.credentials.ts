import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class FeedkeepingApi implements ICredentialType {
	name = 'feedkeepingApi';

	displayName = 'Feedkeeping API';

	icon: Icon = {
		light: 'file:../nodes/Feedkeeping/feedkeeping.svg',
		dark: 'file:../nodes/Feedkeeping/feedkeeping.dark.svg',
	};

	documentationUrl = 'https://feedkeeping.com/docs';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			placeholder: 'fk_live_...',
			description:
				'Create a key in the Feedkeeping dashboard under Agents and API. It starts with fk_live_.',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://feedkeeping.com/api',
			description: 'Leave as is unless Feedkeeping support gave you another address',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl.replace(/\\/+$/, "")}}',
			url: '/v1/profiles',
			method: 'GET',
		},
	};
}

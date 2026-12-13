# n8n-nodes-feedkeeping

This is an n8n community node. It lets you use [Feedkeeping](https://feedkeeping.com) in your n8n workflows.

Feedkeeping publishes video, images and text to TikTok, Instagram, YouTube, LinkedIn, Facebook, X, Threads, Bluesky, Discord, Telegram, Slack, Mastodon and Dev.to with one request (Pinterest, Reddit, Google Business and Hashnode are coming soon). Every network answers in the same shape: a status, the live link, or the network's own error.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation)
[Operations](#operations)
[Credentials](#credentials)
[Compatibility](#compatibility)
[Usage](#usage)
[Resources](#resources)
[Version history](#version-history)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation.

In short: in n8n, open **Settings → Community Nodes**, select **Install**, enter `n8n-nodes-feedkeeping` and confirm. The **Feedkeeping** node then appears in the nodes panel.

## Operations

**Post**

- **Create**: publish now, or schedule, to one or more networks.
  - Text only, or with files from the input item's binary fields: one video, up to 20 images (a carousel), or a document. Name several binary fields separated by commas to send several files.
  - Profile (brand) to post from, picked from a list loaded from your account.
  - Caption and title.
  - Schedule For: a date and time. Times without a time zone use the workflow's time zone.
  - Draft: save it as a draft in the dashboard instead of publishing.
  - Require Approval: hold it until you approve it in the dashboard.
  - Return Immediately: don't wait for every network to answer; read the results later with **Get**.
  - Network Options (JSON): per-network settings such as `{"youtube": {"privacy_status": "unlisted"}, "instagram": {"media_type": "REELS"}}`. See [per-network fields](https://feedkeeping.com/docs#per-network-fields).
- **Get**: a post and each network's result.
- **Get Many**: posts, newest first, optionally filtered by status (up to the 200 newest).
- **Cancel**: cancel a scheduled post. Published posts are not removed from the networks.

**Profile** (a brand: a set of connected social accounts)

- **Get Many**: profiles and their connected accounts.
- **Create**: a new profile. Connect its social accounts afterwards in the Feedkeeping dashboard.

The node can also be used as a tool by the n8n **AI Agent**, so an agent can publish, schedule and check posts.

## Credentials

You need a Feedkeeping account and an API key.

1. Sign up at [feedkeeping.com](https://feedkeeping.com) and connect the social accounts you want to post to.
2. In the dashboard, open **Agents and API** and create a key. It starts with `fk_live_`. You decide what each key may do: read only, draft, publish after your approval, or publish straight away.
3. In n8n, create a **Feedkeeping API** credential and paste the key into **API Key**. Leave **Base URL** as `https://feedkeeping.com/api`.

n8n checks the key when you save the credential.

## Compatibility

Tested with n8n 2.50.9 (self-hosted). Built with `@n8n/node-cli` 1.5.5. The package has no runtime dependencies.

## Usage

**Post a video from an earlier node.** Any node that outputs a file works: Google Drive, Dropbox, HTTP Request, Read/Write Files from Disk, a Form Trigger. In **Post → Create**, turn on **Attach Media** and set **Input Binary Fields** to the field holding the file (usually `data`). The file's type comes from n8n, so a video is posted as a video.

**Several files in one post.** Put the files on one item under different binary fields, for example with a **Merge** node set to *Combine by Position*, then list the fields: `image1, image2, image3`.

**What comes back.** A published or scheduled post returns its ID, status and a `results` object with one entry per network:

```json
{
  "id": "post_3f9c...",
  "status": "partial",
  "results": {
    "tiktok": { "ok": true, "status": "published", "url": "https://www.tiktok.com/@...", "error": null },
    "instagram": { "ok": false, "status": "failed", "url": null, "error": "...the network's own reason..." }
  }
}
```

A draft, or a post waiting for approval, returns `{ "approval_id", "status", "message" }` instead.

**Errors.** When Feedkeeping refuses a request (an unknown network, a profile that doesn't exist, a bad option, a plan limit), the node fails with Feedkeeping's own message. Turn on **Settings → On Error → Continue** to pass the error on as an item instead.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Feedkeeping API documentation](https://feedkeeping.com/docs)
- [Feedkeeping OpenAPI spec](https://feedkeeping.com/openapi.json)
- [Feedkeeping and n8n](https://feedkeeping.com/integrations/n8n)

## Version history

### 0.1.0

First release: Post (Create, Get, Get Many, Cancel) and Profile (Get Many, Create), usable as an AI Agent tool.

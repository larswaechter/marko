---
title: Business API
tags: [business, api]
lang: en
---
# Business API

The REST API is available on the **Team** and **Company** plans.

```
https://api.nuvora.example/v2
```

## Authentication

Create a token in the web app under **Settings > API**. Tokens expire after **90 days**. Send it with every request:

```
Authorization: Bearer YOUR_TOKEN
```

## Endpoints

| Method | Path | What it does |
|---|---|---|
| GET | /accounts | List accounts and balances |
| GET | /accounts/{id}/transactions | List transactions, 100 per page |
| POST | /payments | Prepare a SEPA transfer |

A payment created by the API is only sent after someone approves it in the app.

```sh
curl https://api.nuvora.example/v2/accounts \
  -H "Authorization: Bearer $NUVORA_TOKEN"
```

## Webhooks

We post an event to your URL for each new transaction. Check the header `X-Nuvora-Signature`, an HMAC-SHA256 of the body with your webhook secret. We retry failed deliveries for 24 hours.

## Rate limits and errors

| Plan | Requests per minute |
|---|---|
| Team | 60 |
| Company | 600 |

| Status | Meaning |
|---|---|
| 401 | Token missing or expired |
| 403 | The token may not do this |
| 429 | Too many requests; wait the seconds in `Retry-After` |

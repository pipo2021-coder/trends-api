# Trends API

Backend for a social media trend and media-monitoring platform focused on Bolivia.
It collects social media data, detects trending topics, analyzes comment sentiment
and generates PDF reports.

## Stack

NestJS 11 · TypeScript · MongoDB (Mongoose) · JWT auth · Socket.IO ·
OpenAI API (embeddings) · jsreport (PDF reports) · Docker · PM2 · Jest

## Modules

| Module | What it does |
| --- | --- |
| `auth`, `users` | JWT access/refresh tokens and user management |
| `scrapers`, `datasets` | Collects TikTok data through an external scraper service and stores datasets |
| `embeddings`, `trends` | Generates embeddings and groups videos into trends |
| `comments` | Comment analysis |
| `reports` | PDF report generation through jsreport |
| `page-insights` | Daily metrics collectors for social pages, forecasts and reports |
| `notifications`, `cron` | Scheduled jobs and notifications |

The clustering and scraping services are separate and are not part of this repository.

## Run locally

```bash
npm install
cp .env.example .env
npm run start:dev
npm run test
```

## Configuration

Copy `.env.example` and fill in your own values. Never commit real secrets.

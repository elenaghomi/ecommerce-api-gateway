# E-Commerce API Gateway

This repository contains the Edge API Gateway used to route traffic from the frontend application to our internal catalog and product services.

## Deployment Setup

1. Fork or clone this repository.
2. In your deployment platform (e.g., Vercel), set the environment variable `CATALOG_API_URL` to point to the main backend server.
3. Deploy the project. The gateway will automatically handle header mapping and request forwarding.
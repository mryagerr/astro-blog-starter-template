---
title: 'Pulling Data from REST APIs'
description: 'Use HTTP requests to fetch structured data from any REST API — including authentication, pagination, rate limiting, and error handling.'
pubDate: 'Mar 24 2026'
updatedDate: 'Dec 30 2026'
heroImage: '/blog-rest-apis.png'
difficulty: 'low'
tags: ['collection']
---

REST APIs are the most common way to pull structured data from external services. Once you understand the pattern, you can collect data from virtually any source that exposes an HTTP endpoint: weather services, financial data providers, government databases, SaaS platforms, and more.

## What Is a REST API?

A REST API accepts HTTP requests and returns structured data: almost always JSON. You send a `GET` request to a URL (the **endpoint**), and the server responds with data.

```
GET https://api.example.com/users?limit=50&page=1
```

The URL has three parts that matter:
- **Base URL**: `https://api.example.com`
- **Path**: `/users` (identifies the resource)
- **Query parameters**: `?limit=50&page=1` (filters and options)

## Making Your First Request

The `requests` library is the standard Python tool for HTTP:

```python
import requests

response = requests.get("https://api.example.com/users", timeout=30)
print(response.status_code)  # 200 = success
print(response.json())       # parse the JSON body
```

Always check the status code before using the response. A `200` means success; `4xx` means your request was wrong; `5xx` means the server had a problem.

```python
response = requests.get("https://api.example.com/users", timeout=30)
response.raise_for_status()  # raises an exception for 4xx/5xx
data = response.json()
```

`raise_for_status()` is the simplest way to make failures loud rather than silent.

Pass a `timeout` every time, too. `requests` has no default, so if a server accepts the connection and then never answers, your script waits forever without an error. The number is how many seconds the server may stay silent, not a limit on the whole download, so 30 is safe even for large responses.

## Authentication

Most APIs require authentication. The three most common methods:

### API Key in a Header

```python
headers = {"Authorization": "Bearer YOUR_API_KEY"}
response = requests.get(url, headers=headers, timeout=30)
```

Some APIs use a custom header name:
```python
headers = {"X-API-Key": "YOUR_API_KEY"}
```

### API Key as a Query Parameter

```python
params = {"api_key": "YOUR_API_KEY", "limit": 100}
response = requests.get(url, params=params, timeout=30)
```

Use this only when the API offers nothing else. The key becomes part of the URL, and URLs end up in logs. They also end up in the message that `raise_for_status()` produces, so one failed request can print your key.

### HTTP Basic Auth

```python
response = requests.get(url, auth=("username", "password"), timeout=30)
```

Store credentials in environment variables, never hardcode them:

```python
import os

API_KEY = os.environ["MY_API_KEY"]
headers = {"Authorization": f"Bearer {API_KEY}"}
```

## Handling Pagination

Most APIs won't return all records in one response. They paginate: splitting results across multiple pages. There are three common pagination styles:

### Page-Number Pagination

```python
import requests

def fetch_all_pages(base_url, headers, page_size=100):
    records = []
    page = 1

    while True:
        resp = requests.get(
            base_url,
            headers=headers,
            params={"page": page, "per_page": page_size},
            timeout=30,
        )
        resp.raise_for_status()
        batch = resp.json().get("results", [])

        if not batch:
            break  # past the last page
        records.extend(batch)
        page += 1

    return records
```

Stop on an empty page, not on a short one. The tempting check is `len(batch) < page_size`, and it can lose data without any error. Many APIs cap the page size, so a request for 100 records may return 50. The short first page then looks like the last one, and everything after it is dropped.

Some APIs also return a total count or a link to the next page. When yours does, use that to decide when to stop, because a few APIs answer a request past the last page with a `404` instead of an empty list. Either way, compare the number of records you collected with the total the API reports.

### Cursor-Based Pagination

Some APIs return a `next_cursor` or `next_page_token` instead of a page number:

```python
def fetch_all_cursor(base_url, headers):
    records = []
    cursor = None

    while True:
        params = {"cursor": cursor} if cursor else {}
        resp = requests.get(base_url, headers=headers, params=params, timeout=30)
        resp.raise_for_status()
        data = resp.json()

        records.extend(data["items"])
        cursor = data.get("next_cursor")

        if not cursor:
            break

    return records
```

### Link Header Pagination (GitHub style)

Some APIs embed the next-page URL directly in the `Link` response header:

```python
def fetch_all_link(start_url, headers):
    records = []
    url = start_url

    while url:
        resp = requests.get(url, headers=headers, timeout=30)
        resp.raise_for_status()
        records.extend(resp.json())

        # requests has already parsed the Link header into resp.links
        url = resp.links.get("next", {}).get("url")

    return records
```

## Rate Limiting

APIs limit how many requests you can make per minute or per day. If you exceed the limit, you get a `429 Too Many Requests` response, often with a `Retry-After` header that says how long to wait. The header comes in two forms: a number of seconds, or a date such as `Wed, 30 Dec 2026 15:30:00 GMT`. Code that assumes a number crashes on the date.

You don't have to write this logic yourself. `requests` is built on a library called `urllib3`, which already handles both forms. Set it up once on a session and use the session for every call:

```python
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

def make_session(headers=None):
    retry = Retry(
        total=5,                                     # give up after five retries
        backoff_factor=1,                            # without Retry-After: 0, 2, 4, 8, 16 seconds
        status_forcelist=[429, 500, 502, 503, 504],  # temporary problems worth retrying
    )
    session = requests.Session()
    session.headers.update(headers or {})
    session.mount("https://", HTTPAdapter(max_retries=retry))
    return session

session = make_session({"Authorization": f"Bearer {API_KEY}"})
resp = session.get("https://api.example.com/users", timeout=30)
```

If the server still fails after the fifth retry, you get a `RetryError`. That limit matters. A loop that retries a `429` with no limit can run all night against an API that has blocked you.

The list leaves out `400`, `401`, `403` and `404` on purpose. Those mean the request itself is wrong, and sending it again won't fix it.

Adding a small `time.sleep(0.1)` between requests is good practice even before you hit rate limits: it avoids hammering the server.

## A Complete Collection Script

Here's a full example that ties everything together:

```python
import csv
import os
import time
from pathlib import Path

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

API_BASE = "https://api.example.com"
API_KEY  = os.environ["EXAMPLE_API_KEY"]

def make_session():
    retry = Retry(total=5, backoff_factor=1, status_forcelist=[429, 500, 502, 503, 504])
    session = requests.Session()
    session.headers["Authorization"] = f"Bearer {API_KEY}"
    session.mount("https://", HTTPAdapter(max_retries=retry))
    return session

def fetch_records(session, endpoint, page_size=100):
    """Fetch all records from a paginated endpoint."""
    records = []
    page = 1

    while True:
        resp = session.get(
            f"{API_BASE}/{endpoint}",
            params={"page": page, "per_page": page_size},
            timeout=30,
        )
        resp.raise_for_status()
        batch = resp.json().get("results", [])

        if not batch:
            break
        records.extend(batch)
        print(f"  Page {page}: {len(batch)} records")

        page += 1
        time.sleep(0.2)  # polite delay

    return records

def save_csv(records, path):
    if not records:
        print("No records to save.")
        return

    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)

    # Records don't always have the same fields, so collect every name that appears
    fieldnames = list(dict.fromkeys(key for record in records for key in record))

    with open(path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(records)
    print(f"Saved {len(records)} records to {path}")

if __name__ == "__main__":
    print("Fetching users...")
    users = fetch_records(make_session(), "users")
    save_csv(users, "data/raw/users.csv")
```

Taking the column names from the first record alone is a common shortcut. It fails with a `ValueError` as soon as a later record has a field the first one didn't. Here, a record that lacks a field gets an empty cell instead.

## Useful Tools for Exploring APIs

Before writing code, explore the API manually:

- **curl**: Quick command-line requests: `curl -H "Authorization: Bearer KEY" https://api.example.com/users`
- **httpie**: More readable CLI alternative: `http GET https://api.example.com/users Authorization:"Bearer KEY"` (type the `https://`, because without it httpie sends your key over plain HTTP)
- **Postman / Insomnia**: GUI tools for building and testing requests

## Next Steps

- **[Organizing Data with SQL](/article/organizing-data-with-sql/)**: Load your collected data into a database.
- **[Python & Pandas for Data Wrangling](/article/python-pandas-data-wrangling/)**: Clean and reshape the data you've pulled.
- **[Building Your First Data Pipeline](/article/building-your-first-data-pipeline/)**: Combining API collection with transformation and loading into a full automated workflow.
- **[Working with WebSockets and Streaming Data](/article/working-with-websockets-and-streaming-data/)**: What to use when polling an endpoint every few seconds isn't fast enough.

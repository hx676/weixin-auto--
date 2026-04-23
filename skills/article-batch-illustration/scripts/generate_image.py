#!/usr/bin/env python3
"""
Image generator for article-batch-illustration.

Supports:
- grsai (default): submit task -> poll result -> download image
- gemini: official Google AI Studio image generation

Usage:
    python generate_image.py --prompt "..." --output output.png
    python generate_image.py --provider grsai --api-key sk-xxx --prompt "..." --output output.png
    python generate_image.py --provider gemini --api-key AIza... --prompt "..." --output output.png
"""

import argparse
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

DEFAULT_PROVIDER = "grsai"

DEFAULT_GRSAI_API_URL = "https://grsai.dakka.com.cn"
DEFAULT_GRSAI_MODEL = "nano-banana-2"

DEFAULT_GEMINI_API_URL = "https://generativelanguage.googleapis.com"
DEFAULT_GEMINI_MODEL = "gemini-3-pro-image-preview"

DEFAULT_ASPECT_RATIO = "16:9"
DEFAULT_RESOLUTION = "2K"

MAX_RETRIES = 3
RETRY_DELAY = 5  # seconds


def ensure_parent_dir(path):
    directory = os.path.dirname(path)
    if directory:
        os.makedirs(directory, exist_ok=True)


def http_json_post(url, payload, headers, timeout=120):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        body = resp.read().decode("utf-8")
    return json.loads(body)


def download_binary(url, output_path):
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "article-batch-illustration/1.0",
        },
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = resp.read()

    ensure_parent_dir(output_path)
    with open(output_path, "wb") as f:
        f.write(data)

    print(f"[OK] Image saved: {output_path} ({len(data)} bytes)")
    return output_path


def generate_image_gemini(prompt, output_path, api_key, api_url, model, aspect_ratio, resolution):
    endpoint = f"{api_url.rstrip('/')}/v1beta/models/{model}:generateContent"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "responseModalities": ["TEXT", "IMAGE"],
            "imageConfig": {
                "aspectRatio": aspect_ratio,
                "imageSize": resolution,
            },
        },
    }
    headers = {
        "x-goog-api-key": api_key,
        "Content-Type": "application/json",
    }

    for attempt in range(MAX_RETRIES):
        try:
            result = http_json_post(endpoint, payload, headers)

            candidates = result.get("candidates", [])
            if not candidates:
                print("[WARN] No candidates in response", file=sys.stderr)
                if attempt < MAX_RETRIES - 1:
                    time.sleep(RETRY_DELAY)
                    continue
                return None

            parts = candidates[0].get("content", {}).get("parts", [])
            for part in parts:
                if "inlineData" in part and not part.get("thought"):
                    img_data = base64.b64decode(part["inlineData"]["data"])
                    ensure_parent_dir(output_path)
                    with open(output_path, "wb") as f:
                        f.write(img_data)
                    print(f"[OK] Image saved: {output_path} ({len(img_data)} bytes)")
                    return output_path

            print(f"[WARN] No image data in response (attempt {attempt + 1}/{MAX_RETRIES})", file=sys.stderr)
            if attempt < MAX_RETRIES - 1:
                time.sleep(RETRY_DELAY)

        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="replace")
            print(f"[ERROR] HTTP {e.code}: {body[:500]}", file=sys.stderr)
            if e.code == 429 or e.code >= 500:
                if attempt < MAX_RETRIES - 1:
                    wait = RETRY_DELAY * (attempt + 1)
                    print(f"[INFO] Retrying in {wait}s...", file=sys.stderr)
                    time.sleep(wait)
                    continue
            return None
        except Exception as e:
            print(f"[ERROR] {e}", file=sys.stderr)
            if attempt < MAX_RETRIES - 1:
                time.sleep(RETRY_DELAY)
                continue
            return None

    return None


def submit_grsai_task(prompt, api_key, api_url, model, aspect_ratio, resolution, reference_urls):
    endpoint = f"{api_url.rstrip('/')}/v1/draw/nano-banana"
    payload = {
        "model": model,
        "prompt": prompt,
        "aspectRatio": aspect_ratio,
        "webHook": "-1",
        "shutProgress": True,
    }
    if resolution:
        payload["imageSize"] = resolution
    if reference_urls:
        payload["urls"] = reference_urls

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    for attempt in range(MAX_RETRIES):
        try:
            result = http_json_post(endpoint, payload, headers)
            if result.get("code") != 0 or not result.get("data", {}).get("id"):
                message = result.get("msg") or result.get("message") or json.dumps(result, ensure_ascii=False)
                print(f"[ERROR] grsai submit failed: {message[:500]}", file=sys.stderr)
                return None
            task_id = str(result["data"]["id"])
            print(f"[OK] grsai task submitted: {task_id}")
            return task_id

        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="replace")
            print(f"[ERROR] HTTP {e.code}: {body[:500]}", file=sys.stderr)
            if e.code == 429 or e.code >= 500:
                if attempt < MAX_RETRIES - 1:
                    wait = RETRY_DELAY * (attempt + 1)
                    print(f"[INFO] Retrying in {wait}s...", file=sys.stderr)
                    time.sleep(wait)
                    continue
            return None
        except Exception as e:
            print(f"[ERROR] {e}", file=sys.stderr)
            if attempt < MAX_RETRIES - 1:
                time.sleep(RETRY_DELAY)
                continue
            return None

    return None


def poll_grsai_result(task_id, api_key, api_url, poll_interval, poll_timeout):
    endpoint = f"{api_url.rstrip('/')}/v1/draw/result"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    deadline = time.time() + poll_timeout
    poll_count = 0

    while time.time() < deadline:
        poll_count += 1
        try:
            result = http_json_post(endpoint, {"id": task_id}, headers)
            data = result.get("data", result)
            progress = data.get("progress", 0)
            status = data.get("status")
            print(f"[INFO] Poll #{poll_count}: status={status} progress={progress}")

            if status == "failed" or data.get("failure_reason") or data.get("error"):
                reason = data.get("failure_reason") or data.get("error") or "Unknown error"
                print(f"[ERROR] grsai task failed: {reason}", file=sys.stderr)
                return None

            results = data.get("results") or []
            if progress >= 100 and results:
                image_url = results[0].get("url")
                if image_url:
                    return image_url
                print("[ERROR] grsai task completed but no image URL returned", file=sys.stderr)
                return None

        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="replace")
            print(f"[WARN] Poll HTTP {e.code}: {body[:300]}", file=sys.stderr)
        except Exception as e:
            print(f"[WARN] Poll error: {e}", file=sys.stderr)

        time.sleep(poll_interval)

    print(f"[ERROR] grsai polling timed out after {poll_timeout}s", file=sys.stderr)
    return None


def generate_image_grsai(
    prompt,
    output_path,
    api_key,
    api_url,
    model,
    aspect_ratio,
    resolution,
    poll_interval,
    poll_timeout,
    reference_urls,
):
    task_id = submit_grsai_task(
        prompt=prompt,
        api_key=api_key,
        api_url=api_url,
        model=model,
        aspect_ratio=aspect_ratio,
        resolution=resolution,
        reference_urls=reference_urls,
    )
    if not task_id:
        return None

    image_url = poll_grsai_result(
        task_id=task_id,
        api_key=api_key,
        api_url=api_url,
        poll_interval=poll_interval,
        poll_timeout=poll_timeout,
    )
    if not image_url:
        return None

    print(f"[INFO] Downloading result from: {image_url}")
    return download_binary(image_url, output_path)


def main():
    parser = argparse.ArgumentParser(description="Generate image for article-batch-illustration")
    parser.add_argument("--prompt", "-p", required=True, help="Image generation prompt")
    parser.add_argument("--output", "-o", required=True, help="Output file path")
    parser.add_argument("--provider", choices=["grsai", "gemini"], default=DEFAULT_PROVIDER,
                        help="Image backend provider")
    parser.add_argument("--api-key", default="",
                        help="API key. Falls back to provider-specific environment variable.")
    parser.add_argument("--api-url", default="",
                        help="API base URL. Falls back to provider default.")
    parser.add_argument("--model", default="",
                        help="Model name. Falls back to provider default.")
    parser.add_argument("--aspect-ratio", default=DEFAULT_ASPECT_RATIO,
                        help="Aspect ratio: 1:1, 2:3, 3:2, 3:4, 4:3, 4:5, 5:4, 9:16, 16:9, 21:9")
    parser.add_argument("--resolution", default=DEFAULT_RESOLUTION,
                        help="Resolution / image size: 1K, 2K, 4K")
    parser.add_argument("--poll-interval", type=float, default=3.0,
                        help="grsai polling interval in seconds")
    parser.add_argument("--poll-timeout", type=int, default=180,
                        help="grsai polling timeout in seconds")
    parser.add_argument("--url", dest="reference_urls", action="append", default=[],
                        help="Optional reference image URL for grsai image-to-image mode; can be passed multiple times")
    args = parser.parse_args()

    if args.provider == "grsai":
        api_key = args.api_key or os.environ.get("GRSAI_API_KEY", "")
        api_url = args.api_url or os.environ.get("GRSAI_BASE_URL", DEFAULT_GRSAI_API_URL)
        model = args.model or os.environ.get("GRSAI_MODEL", DEFAULT_GRSAI_MODEL)
    else:
        api_key = args.api_key or os.environ.get("GEMINI_API_KEY", "")
        api_url = args.api_url or DEFAULT_GEMINI_API_URL
        model = args.model or DEFAULT_GEMINI_MODEL

    if not api_key:
        print(f"[ERROR] No API key provided for provider={args.provider}.", file=sys.stderr)
        sys.exit(1)

    if args.provider == "grsai":
        result = generate_image_grsai(
            prompt=args.prompt,
            output_path=args.output,
            api_key=api_key,
            api_url=api_url,
            model=model,
            aspect_ratio=args.aspect_ratio,
            resolution=args.resolution,
            poll_interval=args.poll_interval,
            poll_timeout=args.poll_timeout,
            reference_urls=args.reference_urls,
        )
    else:
        result = generate_image_gemini(
            prompt=args.prompt,
            output_path=args.output,
            api_key=api_key,
            api_url=api_url,
            model=model,
            aspect_ratio=args.aspect_ratio,
            resolution=args.resolution,
        )

    if result:
        print(f"[OK] Done: {result}")
        sys.exit(0)

    print("[ERROR] Failed to generate image.", file=sys.stderr)
    sys.exit(1)


if __name__ == "__main__":
    main()

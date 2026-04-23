import type { CliArgs } from "../types";

const DEFAULT_BASE_URL = "https://grsai.dakka.com.cn";
const DEFAULT_MODEL = "nano-banana-2";

type GrsaiSubmitResponse = {
  code?: number;
  msg?: string;
  message?: string;
  data?: {
    id?: string | number;
  };
};

type GrsaiResultResponse = {
  data?: {
    progress?: number;
    status?: string;
    failure_reason?: string;
    error?: string;
    results?: Array<{ url?: string }>;
  };
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getApiKey(): string | null {
  return process.env.GRSAI_API_KEY || null;
}

function getBaseUrl(): string {
  const base = process.env.GRSAI_BASE_URL || DEFAULT_BASE_URL;
  return base.replace(/\/+$/g, "");
}

function getImageSize(args: CliArgs): string {
  if (args.imageSize === "1K" || args.imageSize === "2K" || args.imageSize === "4K") return args.imageSize;
  return args.quality === "2k" ? "2K" : "1K";
}

async function postJson<T>(url: string, apiKey: string, payload: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`GRSAI API error (${res.status}): ${err}`);
  }

  return (await res.json()) as T;
}

async function submitTask(prompt: string, model: string, args: CliArgs, apiKey: string): Promise<string> {
  const response = await postJson<GrsaiSubmitResponse>(`${getBaseUrl()}/v1/draw/nano-banana`, apiKey, {
    model,
    prompt,
    aspectRatio: args.aspectRatio || "16:9",
    imageSize: getImageSize(args),
    webHook: "-1",
    shutProgress: true,
    urls: args.referenceUrls.length ? args.referenceUrls : undefined,
  });

  const taskId = response.data?.id;
  if ((response.code ?? 0) !== 0 || !taskId) {
    throw new Error(response.msg || response.message || "GRSAI submit failed");
  }

  return String(taskId);
}

async function pollTask(taskId: string, apiKey: string): Promise<string> {
  const deadline = Date.now() + 300_000;

  while (Date.now() < deadline) {
    const response = await postJson<GrsaiResultResponse>(`${getBaseUrl()}/v1/draw/result`, apiKey, {
      id: taskId,
    });
    const data = response.data || {};

    if (data.failure_reason || data.error || data.status === "failed") {
      throw new Error(data.failure_reason || data.error || "GRSAI task failed");
    }

    if ((data.progress ?? 0) >= 100 && data.results?.[0]?.url) {
      return data.results[0].url!;
    }

    await sleep(3000);
  }

  throw new Error("GRSAI polling timed out after 300s");
}

async function downloadImage(url: string): Promise<Uint8Array> {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "baoyu-image-gen/1.0",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to download GRSAI image (${response.status})`);
  }

  return new Uint8Array(await response.arrayBuffer());
}

export function getDefaultModel(): string {
  return process.env.GRSAI_IMAGE_MODEL || DEFAULT_MODEL;
}

export async function generateImage(
  prompt: string,
  model: string,
  args: CliArgs
): Promise<Uint8Array> {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("GRSAI_API_KEY is required");

  if (args.referenceImages.length > 0) {
    throw new Error(
      "Local reference images are not supported with GRSAI in baoyu-image-gen. Upload the reference first and pass --ref-url."
    );
  }

  const taskId = await submitTask(prompt, model, args, apiKey);
  const imageUrl = await pollTask(taskId, apiKey);
  return downloadImage(imageUrl);
}

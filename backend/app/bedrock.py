import json
from concurrent.futures import ThreadPoolExecutor

import boto3

from .config import settings

_client = None


def _bedrock():
    global _client
    if _client is None:
        _client = boto3.client("bedrock-runtime", region_name=settings.bedrock_region)
    return _client


def vec_literal(vec: list[float]) -> str:
    """Formato de texto que pgvector acepta con el cast ::vector."""
    return "[" + ",".join(f"{x:.6f}" for x in vec) + "]"


def embed(text: str) -> list[float]:
    resp = _bedrock().invoke_model(
        modelId=settings.embed_model_id,
        contentType="application/json",
        accept="application/json",
        body=json.dumps({"inputText": text, "dimensions": 512, "normalize": True}),
    )
    return json.loads(resp["body"].read())["embedding"]


def embed_many(texts: list[str], workers: int = 8) -> list[list[float]]:
    with ThreadPoolExecutor(max_workers=workers) as pool:
        return list(pool.map(embed, texts))


def converse(system: str, messages: list[dict], max_tokens: int = 700, temperature: float = 0.3) -> str:
    resp = _bedrock().converse(
        modelId=settings.llm_model_id,
        system=[{"text": system}],
        messages=messages,
        inferenceConfig={"maxTokens": max_tokens, "temperature": temperature},
    )
    return resp["output"]["message"]["content"][0]["text"].strip()

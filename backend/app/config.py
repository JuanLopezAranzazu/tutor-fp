import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str = os.environ.get("DATABASE_URL", "")
    jwt_secret: str = os.environ.get("JWT_SECRET", "dev-secret-change-me")
    docs_bucket: str = os.environ.get("DOCS_BUCKET", "")
    bedrock_region: str = os.environ.get("BEDROCK_REGION", "us-east-1")
    llm_model_id: str = os.environ.get("LLM_MODEL_ID", "amazon.nova-lite-v1:0")
    embed_model_id: str = os.environ.get("EMBED_MODEL_ID", "amazon.titan-embed-text-v2:0")
    registration_code: str = os.environ.get("REGISTRATION_CODE", "")
    access_ttl_s: int = 30 * 60
    refresh_ttl_s: int = 7 * 24 * 3600


settings = Settings()

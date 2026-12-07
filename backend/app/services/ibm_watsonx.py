import asyncio
import json
import logging
import re
import time
from typing import Any, Optional

import httpx

from app.config import settings

logger = logging.getLogger(__name__)

IAM_TOKEN_URL = "https://iam.cloud.ibm.com/identity/token"
WATSONX_API_VERSION = "2023-05-29"


class WatsonxConfigError(Exception):
    """Raised when IBM watsonx.ai credentials or project settings are missing."""


class WatsonxAPIError(Exception):
    """Raised when IBM Cloud IAM or watsonx.ai API fails."""


class IBMWatsonxService:
    def __init__(self) -> None:
        self._access_token: Optional[str] = None
        self._token_expires_at: float = 0.0
        self._token_lock = asyncio.Lock()

    def is_configured(self) -> bool:
        return bool(settings.IBM_API_KEY and settings.IBM_PROJECT_ID and settings.IBM_BASE_URL and settings.IBM_MODEL_ID)

    def missing_fields(self) -> list[str]:
        missing = []
        if not settings.IBM_API_KEY:
            missing.append("IBM_API_KEY")
        if not settings.IBM_PROJECT_ID:
            missing.append("IBM_PROJECT_ID")
        if not settings.IBM_BASE_URL:
            missing.append("IBM_BASE_URL")
        if not settings.IBM_MODEL_ID:
            missing.append("IBM_MODEL_ID")
        return missing

    def status_summary(self) -> dict[str, Any]:
        return {
            "configured": self.is_configured(),
            "api_key_set": bool(settings.IBM_API_KEY),
            "project_id_set": bool(settings.IBM_PROJECT_ID),
            "base_url": settings.IBM_BASE_URL,
            "model_id": settings.IBM_MODEL_ID,
            "missing_fields": self.missing_fields(),
        }

    async def _get_iam_token(self, force_refresh: bool = False) -> str:
        if not settings.IBM_API_KEY:
            raise WatsonxConfigError("IBM_API_KEY is not configured.")

        async with self._token_lock:
            now = time.monotonic()
            if not force_refresh and self._access_token and now < (self._token_expires_at - 60):
                return self._access_token

            headers = {
                "Content-Type": "application/x-www-form-urlencoded",
                "Accept": "application/json",
            }
            data = {
                "grant_type": "urn:ibm:params:oauth:grant-type:apikey",
                "apikey": settings.IBM_API_KEY,
            }

            try:
                async with httpx.AsyncClient(timeout=httpx.Timeout(15.0, connect=10.0)) as client:
                    response = await client.post(IAM_TOKEN_URL, headers=headers, data=data)
            except httpx.TimeoutException as exc:
                raise WatsonxAPIError("Timed out while authenticating with IBM Cloud IAM.") from exc
            except httpx.HTTPError as exc:
                raise WatsonxAPIError("Network error while connecting to IBM Cloud IAM.") from exc

            if response.status_code != 200:
                logger.warning("IBM Cloud IAM token request returned status %s", response.status_code)
                raise WatsonxAPIError(
                    f"IBM Cloud IAM authentication failed (HTTP {response.status_code}). Check your IBM_API_KEY."
                )

            payload = response.json()
            token = payload.get("access_token")
            expires_in = int(payload.get("expires_in", 3600))
            if not token:
                raise WatsonxAPIError("IBM Cloud IAM response did not include an access token.")

            self._access_token = token
            self._token_expires_at = time.monotonic() + max(expires_in, 120)
            return token

    async def chat(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        temperature: float = 0.3,
        max_tokens: int = 2048,
        messages_history: Optional[list[dict[str, str]]] = None,
    ) -> str:
        if not self.is_configured():
            missing = ", ".join(self.missing_fields())
            raise WatsonxConfigError(
                f"IBM watsonx.ai is not configured ({missing}). Configure environment variables in backend/.env."
            )

        token = await self._get_iam_token()
        url = f"{settings.IBM_BASE_URL}/ml/v1/text/chat?version={WATSONX_API_VERSION}"

        messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
        if messages_history:
            messages.extend(messages_history)
        messages.append({"role": "user", "content": user_prompt})

        body = {
            "model_id": settings.IBM_MODEL_ID,
            "project_id": settings.IBM_PROJECT_ID,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }

        async def _send(bearer: str) -> httpx.Response:
            headers = {
                "Authorization": f"Bearer {bearer}",
                "Content-Type": "application/json",
                "Accept": "application/json",
            }
            async with httpx.AsyncClient(timeout=httpx.Timeout(60.0, connect=10.0)) as client:
                return await client.post(url, headers=headers, json=body)

        try:
            response = await _send(token)
            if response.status_code == 401:
                token = await self._get_iam_token(force_refresh=True)
                response = await _send(token)
        except httpx.TimeoutException as exc:
            raise WatsonxAPIError("IBM watsonx.ai request timed out. Please try again.") from exc
        except httpx.HTTPError as exc:
            raise WatsonxAPIError("Network error while communicating with IBM watsonx.ai.") from exc

        if response.status_code != 200:
            error_detail = ""
            try:
                err_json = response.json()
                errors = err_json.get("errors") or []
                if errors and isinstance(errors, list):
                    error_detail = errors[0].get("message", "")
                elif err_json.get("error"):
                    error_detail = str(err_json.get("error"))
            except Exception:
                error_detail = response.text[:200]
            logger.warning("IBM watsonx.ai chat API returned status %s", response.status_code)
            raise WatsonxAPIError(
                f"IBM watsonx.ai returned HTTP {response.status_code}"
                + (f": {error_detail}" if error_detail else ".")
            )

        data = response.json()
        choices = data.get("choices") or []
        if not choices:
            raise WatsonxAPIError("IBM watsonx.ai returned an empty response.")
        content = choices[0].get("message", {}).get("content", "")
        if not content:
            raise WatsonxAPIError("IBM watsonx.ai response contained no text content.")
        return content.strip()

    async def chat_json(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        temperature: float = 0.2,
        max_tokens: int = 2400,
    ) -> Any:
        json_instruction = (
            f"{system_prompt}\n\n"
            "CRITICAL OUTPUT FORMAT: Respond with ONLY valid JSON (no markdown code fences, no commentary before or after)."
        )
        raw = await self.chat(
            json_instruction,
            user_prompt,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        return self._extract_json(raw)

    def _extract_json(self, text: str) -> Any:
        cleaned = text.strip()
        fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", cleaned)
        if fence_match:
            cleaned = fence_match.group(1).strip()

        try:
            return json.loads(cleaned)
        except json.JSONDecodeError:
            pass

        # Attempt to slice the outermost JSON object or array
        for start_char, end_char in (("{", "}"), ("[", "]")):
            start = cleaned.find(start_char)
            end = cleaned.rfind(end_char)
            if start != -1 and end != -1 and end > start:
                candidate = cleaned[start : end + 1]
                try:
                    return json.loads(candidate)
                except json.JSONDecodeError:
                    continue

        raise WatsonxAPIError("IBM watsonx.ai returned a response that could not be parsed as valid JSON.")

    async def test_connection(self) -> dict[str, Any]:
        summary = self.status_summary()
        if not self.is_configured():
            return {
                **summary,
                "connected": False,
                "message": f"Missing configuration: {', '.join(summary['missing_fields'])}",
            }

        try:
            await self._get_iam_token(force_refresh=True)
            reply = await self.chat(
                "You are a connectivity probe.",
                "Reply with the single word: READY",
                temperature=0.0,
                max_tokens=16,
            )
            return {
                **summary,
                "connected": True,
                "message": f"Connected to IBM watsonx.ai ({settings.IBM_MODEL_ID}). Probe response: {reply[:40]}",
            }
        except (WatsonxConfigError, WatsonxAPIError) as exc:
            return {
                **summary,
                "connected": False,
                "message": str(exc),
            }


watsonx_service = IBMWatsonxService()

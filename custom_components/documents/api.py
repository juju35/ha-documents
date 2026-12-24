"""A small client for the REST API of Paperless-ngx.

Every answer is read with a limit: the server is the user's own, but its address may be mistyped.
"""

from __future__ import annotations

import json
from collections.abc import AsyncIterator, Mapping
from contextlib import asynccontextmanager
from typing import Any

import aiohttp

# Version 9 gives the creation date as a date; it is served by Paperless-ngx 2.16 and later.
ACCEPT = "application/json; version=9"
TIMEOUT = aiohttp.ClientTimeout(total=30)
FILE_TIMEOUT = aiohttp.ClientTimeout(total=300, sock_read=30)
MAX_JSON = 20 * 1024 * 1024
PAGE_SIZE = 1000
MAX_PAGES = 20


class PaperlessError(Exception):
    """Paperless-ngx could not be read."""


class PaperlessAuthError(PaperlessError):
    """The token is refused."""


class PaperlessVersionError(PaperlessError):
    """The server is too old for this API version."""


class PaperlessForbidden(PaperlessError):
    """The token's user lacks a permission."""


class PaperlessNotFound(PaperlessError):
    """No such document, or no Paperless-ngx at this address."""


def _raise_for(status: int) -> None:
    if status == 401:
        raise PaperlessAuthError("the token is refused")
    if status == 403:
        raise PaperlessForbidden("the token's user lacks a permission")
    if status == 404:
        raise PaperlessNotFound("not found")
    if status == 406:
        raise PaperlessVersionError("the server is too old")
    if status >= 300:
        raise PaperlessError(f"HTTP {status}")


class PaperlessApi:
    """The calls the integration needs."""

    def __init__(self, session: aiohttp.ClientSession, url: str, token: str) -> None:
        self._session = session
        self.url = url.rstrip("/")
        self._headers = {"Authorization": f"Token {token}", "Accept": ACCEPT}

    @asynccontextmanager
    async def _open(
        self, method: str, path: str, timeout: aiohttp.ClientTimeout = TIMEOUT, **kwargs: Any
    ) -> AsyncIterator[aiohttp.ClientResponse]:
        # A redirect would take the token elsewhere, or turn a POST into a GET.
        try:
            async with self._session.request(
                method,
                f"{self.url}/api/{path}",
                headers=self._headers,
                timeout=timeout,
                allow_redirects=False,
                **kwargs,
            ) as response:
                _raise_for(response.status)
                yield response
        except (aiohttp.ClientError, TimeoutError) as err:
            # Neither the error's own text nor its trace (`from None`): they hold the address, and this one is logged.
            raise PaperlessError(f"Paperless-ngx could not be reached ({type(err).__name__})") from None

    async def _json(self, method: str, path: str, **kwargs: Any) -> Any:
        async with self._open(method, path, **kwargs) as response:
            body = bytearray()
            async for chunk in response.content.iter_chunked(65536):
                body += chunk
                if len(body) > MAX_JSON:
                    raise PaperlessError("the answer is too large")
        try:
            return json.loads(body)
        except ValueError as err:
            raise PaperlessError("the answer is not JSON: is this the address of Paperless-ngx?") from err

    async def _dict(self, method: str, path: str, **kwargs: Any) -> dict[str, Any]:
        answer = await self._json(method, path, **kwargs)
        if not isinstance(answer, dict):
            raise PaperlessError("unexpected answer")
        return answer

    async def async_statistics(self) -> dict[str, Any]:
        """How many documents there are, and to sort."""
        return await self._dict("GET", "statistics/")

    async def async_username(self) -> str | None:
        """The user of the token; None when it may not read it."""
        try:
            user = (await self._dict("GET", "ui_settings/")).get("user")
        except (PaperlessForbidden, PaperlessNotFound):
            return None
        return user.get("username") if isinstance(user, dict) else None

    async def async_all(self, kind: str) -> list[dict[str, Any]]:
        """Every tag, correspondent, document type or custom field; none when the token's user may not see them."""
        items: list[dict[str, Any]] = []
        for page in range(1, MAX_PAGES + 1):
            try:
                answer = await self._dict("GET", f"{kind}/", params={"page": page, "page_size": PAGE_SIZE})
            except PaperlessForbidden:
                return items
            items += answer.get("results") or []
            if not answer.get("next"):
                break
        return items

    async def async_documents(self, params: Mapping[str, str | int]) -> dict[str, Any]:
        """A page of documents, without their whole text."""
        return await self._dict("GET", "documents/", params={"truncate_content": "true", **params})

    async def async_document(self, document_id: int) -> dict[str, Any]:
        """One document."""
        return await self._dict("GET", f"documents/{document_id}/")

    async def async_update(self, document_id: int, changes: dict[str, Any]) -> dict[str, Any]:
        """Change a document."""
        return await self._dict("PATCH", f"documents/{document_id}/", json=changes)

    async def async_bulk_edit(self, document_id: int, method: str, parameters: dict[str, Any]) -> None:
        """Edit tags or custom fields without touching the others."""
        await self._json(
            "POST",
            "documents/bulk_edit/",
            json={"documents": [document_id], "method": method, "parameters": parameters},
        )

    @asynccontextmanager
    async def async_file(self, document_id: int, kind: str) -> AsyncIterator[aiohttp.ClientResponse]:
        """The picture (« thumb ») or the file (« preview ») of a document."""
        async with self._open("GET", f"documents/{document_id}/{kind}/", FILE_TIMEOUT) as response:
            yield response

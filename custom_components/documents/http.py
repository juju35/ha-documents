"""The pictures and the files of the documents, read from Paperless-ngx for the users who may see them."""

from __future__ import annotations

import logging
from http import HTTPStatus

from aiohttp import web
from homeassistant.components.http import KEY_HASS, KEY_HASS_USER, HomeAssistantView

from .api import PaperlessError, PaperlessNotFound
from .const import DOMAIN
from .websocket import loaded_entry

_LOGGER = logging.getLogger(__name__)

# What a browser may show, by kind; anything else is not sent. A document never runs as a page of Home Assistant.
TYPES = {
    "thumb": {"image/webp", "image/png", "image/jpeg"},
    "preview": {"application/pdf", "image/webp", "image/png", "image/jpeg", "image/gif", "image/tiff", "text/plain"},
}
MAX_SIZE = {"thumb": 5 * 1024 * 1024, "preview": 200 * 1024 * 1024}


class DocumentView(HomeAssistantView):
    """A document's first page as a picture, or its file."""

    url = f"/api/{DOMAIN}/{{entry_id}}/{{document_id:[0-9]+}}/{{kind:thumb|preview}}"
    name = f"api:{DOMAIN}:document"

    async def get(self, request: web.Request, entry_id: str, document_id: str, kind: str) -> web.StreamResponse:
        """Pass the file on as it comes, up to a limit."""
        entry = loaded_entry(request.app[KEY_HASS], entry_id, request.get(KEY_HASS_USER))
        if entry is None:
            return web.Response(status=HTTPStatus.NOT_FOUND)
        response: web.StreamResponse | None = None
        try:
            async with entry.runtime_data.api.async_file(int(document_id), kind) as source:
                if source.content_type not in TYPES[kind]:
                    return web.Response(status=HTTPStatus.UNSUPPORTED_MEDIA_TYPE)
                response = web.StreamResponse(
                    headers={
                        "Content-Type": source.content_type,
                        "Content-Disposition": "inline",
                        "Cache-Control": "private, max-age=3600",
                        "X-Content-Type-Options": "nosniff",
                    }
                )
                size = 0
                await response.prepare(request)
                async for chunk in source.content.iter_chunked(65536):
                    size += len(chunk)
                    if size > MAX_SIZE[kind]:
                        raise PaperlessError("the file is too large")
                    await response.write(chunk)
                await response.write_eof()
                return response
        except PaperlessNotFound:
            return web.Response(status=HTTPStatus.NOT_FOUND)
        except PaperlessError as err:
            _LOGGER.debug("A file could not be read: %s", err)
            if response is not None and response.prepared:
                # Already on its way: cut, so that the browser does not take it for whole.
                if request.transport is not None:
                    request.transport.close()
                return response
            return web.Response(status=HTTPStatus.BAD_GATEWAY)

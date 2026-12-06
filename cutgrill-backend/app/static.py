from pathlib import PurePosixPath
from starlette.exceptions import HTTPException
from starlette.staticfiles import StaticFiles


class SPAStaticFiles(StaticFiles):
    """Serve assets and React routes without masking missing API routes."""
    async def get_response(self, path, scope):
        try:
            return await super().get_response(path, scope)
        except HTTPException as exc:
            if exc.status_code != 404:
                raise
            if path == "api" or path.startswith("api/") or PurePosixPath(path).suffix:
                raise
            return await super().get_response("index.html", scope)

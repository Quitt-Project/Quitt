from starlette.middleware.body_limit import RequestBodyLimitMiddleware


class UploadLimitMiddleware:
    def __init__(self, app):
        self.app = app
        self.limited_app = RequestBodyLimitMiddleware(
            app,
            max_body_size=5_100_000,
        )

    async def __call__(self, scope, receive, send):
        if (
            scope["type"] == "http"
            and scope["method"] == "POST"
            and scope["path"].startswith("/entries/")
            and scope["path"].endswith("/photos")
        ):
            await self.limited_app(scope, receive, send)
        else:
            await self.app(scope, receive, send)

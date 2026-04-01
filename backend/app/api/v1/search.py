"""Search endpoints backed by Meilisearch."""

import logging

import meilisearch
from fastapi import APIRouter, Depends, HTTPException, Query, status

from backend.app.api.deps import get_current_user
from backend.app.core.config import settings
from backend.app.models.user import User

logger = logging.getLogger(__name__)
router = APIRouter()


def _get_client() -> meilisearch.Client:
    """Return a Meilisearch client configured from application settings."""
    return meilisearch.Client(settings.meilisearch_host, settings.meilisearch_key)


def _search(index_name: str, query: str, page: int, per_page: int) -> dict:
    """Run a paginated search against a Meilisearch index.

    Falls back gracefully when the index does not exist yet (returns empty
    results) so the application works even before data has been indexed.
    """
    try:
        client = _get_client()
        index = client.index(index_name)
        result = index.search(
            query,
            {"offset": (page - 1) * per_page, "limit": per_page},
        )
        return {
            "query": query,
            "page": page,
            "per_page": per_page,
            "results": result.get("hits", []),
            "total": result.get("estimatedTotalHits", 0),
            "engine": "meilisearch",
        }
    except meilisearch.errors.MeilisearchApiError as exc:  # type: ignore[attr-defined]
        # Index not found — return empty results instead of crashing
        if "index_not_found" in str(exc):
            logger.warning("Meilisearch index '%s' not found, returning empty results", index_name)
            return {
                "query": query,
                "page": page,
                "per_page": per_page,
                "results": [],
                "total": 0,
                "engine": "meilisearch",
            }
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Search service error",
        ) from exc
    except Exception as exc:
        logger.error("Meilisearch connection error: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Search service unavailable",
        ) from exc


@router.get("/users")
async def search_users(
    q: str = Query(min_length=1, max_length=200),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=50),
    _current_user: User = Depends(get_current_user),
) -> dict:
    return _search("users", q, page, per_page)


@router.get("/posts")
async def search_posts(
    q: str = Query(min_length=1, max_length=200),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=50),
    _current_user: User = Depends(get_current_user),
) -> dict:
    return _search("posts", q, page, per_page)


@router.get("/groups")
async def search_groups(
    q: str = Query(min_length=1, max_length=200),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=50),
    _current_user: User = Depends(get_current_user),
) -> dict:
    return _search("groups", q, page, per_page)

"""Post feed, comments, likes, reposts, saved posts."""
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from backend.app.api.deps import get_current_user
from backend.app.core.database import get_db
from backend.app.models.post import Comment, Like, Post, PostVisibility, SavedPost
from backend.app.models.friend import Friendship, FriendStatus
from backend.app.models.user import User
from backend.app.schemas.post import CommentCreate, CommentOut, PaginatedPosts, PostCreate, PostOut

router = APIRouter()

@router.post("/", response_model=PostOut, status_code=status.HTTP_201_CREATED)
async def create_post(body: PostCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Post:
    post = Post(author_id=current_user.id, content=body.content, visibility=body.visibility, group_id=body.group_id, repost_of_id=body.repost_of_id)
    db.add(post)
    if body.repost_of_id:
        await db.execute(update(Post).where(Post.id == body.repost_of_id).values(repost_count=Post.repost_count + 1))
    await db.flush()
    result = await db.execute(select(Post).options(selectinload(Post.author), selectinload(Post.media)).where(Post.id == post.id))
    return result.scalar_one()

@router.get("/feed", response_model=PaginatedPosts)
async def get_feed(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db),
                   page: int = Query(1, ge=1), per_page: int = Query(20, ge=1, le=50)) -> dict:
    offset = (page - 1) * per_page
    friend_q = select(Friendship.addressee_id).where(Friendship.requester_id == current_user.id, Friendship.status == FriendStatus.ACCEPTED).union(
        select(Friendship.requester_id).where(Friendship.addressee_id == current_user.id, Friendship.status == FriendStatus.ACCEPTED))
    friend_result = await db.execute(friend_q)
    friend_ids = [row[0] for row in friend_result.all()]
    friend_ids.append(current_user.id)
    count_q = select(func.count()).select_from(Post).where(Post.author_id.in_(friend_ids), Post.is_deleted.is_(False), Post.visibility.in_([PostVisibility.PUBLIC, PostVisibility.FRIENDS]))
    total = (await db.execute(count_q)).scalar() or 0
    stmt = (select(Post).options(selectinload(Post.author), selectinload(Post.media))
            .where(Post.author_id.in_(friend_ids), Post.is_deleted.is_(False), Post.visibility.in_([PostVisibility.PUBLIC, PostVisibility.FRIENDS]))
            .order_by(Post.created_at.desc()).offset(offset).limit(per_page))
    result = await db.execute(stmt)
    return {"items": list(result.scalars().all()), "total": total, "page": page, "per_page": per_page}

@router.get("/{post_id}", response_model=PostOut)
async def get_post(post_id: uuid.UUID, db: AsyncSession = Depends(get_db)) -> Post:
    result = await db.execute(select(Post).options(selectinload(Post.author), selectinload(Post.media)).where(Post.id == post_id, Post.is_deleted.is_(False)))
    post = result.scalar_one_or_none()
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    return post

@router.delete("/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_post(post_id: uuid.UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> None:
    result = await db.execute(select(Post).where(Post.id == post_id))
    post = result.scalar_one_or_none()
    if not post or post.author_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    post.is_deleted = True
    await db.flush()

@router.post("/{post_id}/like", status_code=status.HTTP_201_CREATED)
async def like_post(post_id: uuid.UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    existing = await db.execute(select(Like).where(Like.user_id == current_user.id, Like.post_id == post_id))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Already liked")
    db.add(Like(user_id=current_user.id, post_id=post_id))
    await db.execute(update(Post).where(Post.id == post_id).values(like_count=Post.like_count + 1))
    await db.flush()
    return {"message": "Liked"}

@router.delete("/{post_id}/like", status_code=status.HTTP_204_NO_CONTENT)
async def unlike_post(post_id: uuid.UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> None:
    result = await db.execute(select(Like).where(Like.user_id == current_user.id, Like.post_id == post_id))
    like = result.scalar_one_or_none()
    if not like:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not liked")
    await db.delete(like)
    await db.execute(update(Post).where(Post.id == post_id).values(like_count=Post.like_count - 1))
    await db.flush()

@router.post("/{post_id}/comments", response_model=CommentOut, status_code=status.HTTP_201_CREATED)
async def create_comment(post_id: uuid.UUID, body: CommentCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Comment:
    comment = Comment(post_id=post_id, author_id=current_user.id, content=body.content, parent_id=body.parent_id)
    db.add(comment)
    await db.execute(update(Post).where(Post.id == post_id).values(comment_count=Post.comment_count + 1))
    await db.flush()
    result = await db.execute(select(Comment).options(selectinload(Comment.author)).where(Comment.id == comment.id))
    return result.scalar_one()

@router.get("/{post_id}/comments", response_model=list[CommentOut])
async def list_comments(post_id: uuid.UUID, db: AsyncSession = Depends(get_db), page: int = Query(1, ge=1), per_page: int = Query(20, ge=1, le=100)) -> list[Comment]:
    offset = (page - 1) * per_page
    result = await db.execute(select(Comment).options(selectinload(Comment.author)).where(Comment.post_id == post_id, Comment.is_deleted.is_(False)).order_by(Comment.created_at.asc()).offset(offset).limit(per_page))
    return list(result.scalars().all())

@router.post("/{post_id}/save", status_code=status.HTTP_201_CREATED)
async def save_post(post_id: uuid.UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    existing = await db.execute(select(SavedPost).where(SavedPost.user_id == current_user.id, SavedPost.post_id == post_id))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Already saved")
    db.add(SavedPost(user_id=current_user.id, post_id=post_id))
    await db.flush()
    return {"message": "Post saved"}

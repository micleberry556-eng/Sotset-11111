"""Group / community endpoints."""
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from backend.app.api.deps import get_current_user
from backend.app.core.database import get_db
from backend.app.models.group import Group, GroupMember, GroupRole, GroupType
from backend.app.models.user import User
from backend.app.schemas.group import GroupCreate, GroupMemberOut, GroupOut

router = APIRouter()

@router.post("/", response_model=GroupOut, status_code=status.HTTP_201_CREATED)
async def create_group(body: GroupCreate, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Group:
    existing = await db.execute(select(Group).where(Group.slug == body.slug))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Slug already taken")
    group = Group(name=body.name, slug=body.slug, description=body.description, group_type=body.group_type, owner_id=current_user.id, member_count=1)
    db.add(group)
    await db.flush()
    db.add(GroupMember(group_id=group.id, user_id=current_user.id, role=GroupRole.OWNER))
    await db.flush()
    result = await db.execute(select(Group).options(selectinload(Group.owner)).where(Group.id == group.id))
    return result.scalar_one()

@router.get("/", response_model=list[GroupOut])
async def list_groups(db: AsyncSession = Depends(get_db), page: int = Query(1, ge=1), per_page: int = Query(20, ge=1, le=100), search: str | None = None) -> list[Group]:
    offset = (page - 1) * per_page
    stmt = select(Group).options(selectinload(Group.owner)).where(Group.is_deleted.is_(False), Group.group_type == GroupType.PUBLIC)
    if search:
        stmt = stmt.where(Group.name.ilike(f"%{search}%"))
    stmt = stmt.order_by(Group.member_count.desc()).offset(offset).limit(per_page)
    result = await db.execute(stmt)
    return list(result.scalars().all())

@router.get("/{group_id}", response_model=GroupOut)
async def get_group(group_id: uuid.UUID, db: AsyncSession = Depends(get_db)) -> Group:
    result = await db.execute(select(Group).options(selectinload(Group.owner)).where(Group.id == group_id, Group.is_deleted.is_(False)))
    group = result.scalar_one_or_none()
    if not group:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    return group

@router.post("/{group_id}/join", status_code=status.HTTP_201_CREATED)
async def join_group(group_id: uuid.UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    result = await db.execute(select(Group).where(Group.id == group_id, Group.is_deleted.is_(False)))
    group = result.scalar_one_or_none()
    if not group:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    existing = await db.execute(select(GroupMember).where(GroupMember.group_id == group_id, GroupMember.user_id == current_user.id))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Already a member")
    db.add(GroupMember(group_id=group_id, user_id=current_user.id))
    group.member_count += 1
    await db.flush()
    return {"message": "Joined group"}

@router.get("/{group_id}/members", response_model=list[GroupMemberOut])
async def list_members(group_id: uuid.UUID, db: AsyncSession = Depends(get_db), page: int = Query(1, ge=1), per_page: int = Query(20, ge=1, le=100)) -> list[GroupMember]:
    offset = (page - 1) * per_page
    result = await db.execute(select(GroupMember).options(selectinload(GroupMember.user)).where(GroupMember.group_id == group_id).offset(offset).limit(per_page))
    return list(result.scalars().all())

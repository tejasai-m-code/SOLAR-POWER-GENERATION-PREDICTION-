"""Registration and bearer-token authentication for SolaRizz."""
from __future__ import annotations
import base64, hashlib, hmac, os, re, secrets, time
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field, field_validator
import jwt
from .database import get_connection

router=APIRouter(prefix="/api/auth", tags=["authentication"])
bearer=HTTPBearer(auto_error=False)
JWT_ALGORITHM="HS256"

def _secret():
    value=os.getenv("SOLARIZZ_JWT_SECRET","")
    if len(value)<32:
        raise HTTPException(status_code=503, detail="Authentication is not configured. Set a private SOLARIZZ_JWT_SECRET of at least 32 characters.")
    return value

def _hash_password(password: str) -> str:
    salt=secrets.token_bytes(16)
    iterations=310_000
    derived=hashlib.pbkdf2_hmac("sha256",password.encode(),salt,iterations)
    return "pbkdf2_sha256${}${}${}".format(
        iterations,base64.urlsafe_b64encode(salt).decode(),base64.urlsafe_b64encode(derived).decode()
    )

def _verify_password(password: str, stored: str) -> bool:
    try:
        scheme,iterations,salt_b64,hash_b64=stored.split("$",3)
        if scheme!="pbkdf2_sha256": return False
        salt=base64.urlsafe_b64decode(salt_b64.encode())
        expected=base64.urlsafe_b64decode(hash_b64.encode())
        actual=hashlib.pbkdf2_hmac("sha256",password.encode(),salt,int(iterations))
        return hmac.compare_digest(actual,expected)
    except Exception:
        return False

class RegisterInput(BaseModel):
    model_config=ConfigDict(extra="forbid")
    name: str=Field(min_length=1,max_length=100)
    email: str=Field(min_length=5,max_length=150)
    password: str=Field(min_length=10,max_length=128)
    @field_validator("name")
    @classmethod
    def clean_name(cls,v): return v.strip()
    @field_validator("email")
    @classmethod
    def clean_email(cls,v):
        v=v.strip().lower()
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+",v):
            raise ValueError("Enter a valid email address.")
        return v

class LoginInput(BaseModel):
    model_config=ConfigDict(extra="forbid")
    email: str
    password: str

def _issue_token(user_id: int, email: str):
    now=int(time.time())
    return jwt.encode({"sub":str(user_id),"email":email,"iat":now,"exp":now+int(os.getenv("SOLARIZZ_TOKEN_TTL_SECONDS","86400"))},
                      _secret(),algorithm=JWT_ALGORITHM)

def current_user(credentials: HTTPAuthorizationCredentials|None=Depends(bearer)):
    if not credentials or credentials.scheme.lower()!="bearer":
        raise HTTPException(status_code=401,detail="Authentication required.",headers={"WWW-Authenticate":"Bearer"})
    try:
        payload=jwt.decode(credentials.credentials,_secret(),algorithms=[JWT_ALGORITHM])
        user_id=int(payload["sub"])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401,detail="Invalid or expired access token.",headers={"WWW-Authenticate":"Bearer"})
    except (KeyError,ValueError,TypeError):
        raise HTTPException(status_code=401,detail="Invalid access token.")
    conn=get_connection()
    try:
        cur=conn.cursor(dictionary=True)
        cur.execute("SELECT user_id, name, email, created_at FROM users WHERE user_id = %s",(user_id,))
        user=cur.fetchone()
        cur.close()
    finally: conn.close()
    if not user: raise HTTPException(status_code=401,detail="Account no longer exists.")
    return user

@router.post("/register",status_code=201)
def register(payload:RegisterInput):
    conn=get_connection()
    try:
        cur=conn.cursor()
        try:
            cur.execute("INSERT INTO users (name,email,password_hash) VALUES (%s,%s,%s)",
                        (payload.name,payload.email,_hash_password(payload.password)))
            user_id=cur.lastrowid
            conn.commit()
        except Exception as exc:
            conn.rollback()
            # MySQL/TiDB duplicate-key error.
            if getattr(exc,"errno",None)==1062:
                raise HTTPException(status_code=409,detail="An account with this email already exists.")
            raise
        finally: cur.close()
    finally: conn.close()
    return {"user_id":int(user_id),"name":payload.name,"email":payload.email}

@router.post("/login")
def login(payload:LoginInput):
    email=payload.email.strip().lower()
    conn=get_connection()
    try:
        cur=conn.cursor(dictionary=True)
        cur.execute("SELECT user_id,name,email,password_hash FROM users WHERE email = %s",(email,))
        user=cur.fetchone()
        cur.close()
    finally: conn.close()
    if not user or not _verify_password(payload.password,user["password_hash"]):
        raise HTTPException(status_code=401,detail="Invalid email or password.")
    return {"access_token":_issue_token(int(user["user_id"]),user["email"]),
            "token_type":"bearer",
            "user":{"user_id":int(user["user_id"]),"name":user["name"],"email":user["email"]}}

@router.get("/me")
def me(user=Depends(current_user)):
    return user
